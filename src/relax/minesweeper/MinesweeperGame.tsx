import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  Compass,
  Crown,
  Flame,
  Lightbulb,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sliders,
  Swords,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { saveGlobalRelaxSettings, loadGlobalRelaxSettings } from '../GameStorage';
import {
  applyFirstClickSafety,
  calculateMinesweeperScore,
  chordRevealCell,
  clampMasterConfig,
  countBoardMetrics,
  createInitialBoard,
  findLogicalHint,
  formatTimeMMSS,
  getDailyChallengeConfig,
  getDailyChallengeDateKey,
  MINESWEEPER_DIFFICULTIES,
  revealCell,
  toggleCellMark,
} from './MineEngine';
import { MinesweeperBoard } from './MinesweeperBoard';
import { AchievementBadgeIcon, FlagSvg, MineSvg, MinesweeperLogo } from './MinesweeperIcons';
import {
  MinesweeperGuideModal,
  MinesweeperLeaderboardModal,
  MinesweeperMasterModal,
  MinesweeperSettingsModal,
  MinesweeperStatsModal,
} from './MinesweeperModals';
import { minesweeperSound } from './MinesweeperSound';
import {
  ACHIEVEMENT_CATALOG,
  clearMinesweeperProgress,
  loadMinesweeperProgress,
  loadMinesweeperSettings,
  loadMinesweeperStats,
  recordMinesweeperResult,
  saveMinesweeperProgress,
  saveMinesweeperSettings,
} from './MinesweeperStorage';
import type {
  MasterCustomConfig,
  MinesweeperAchievementId,
  MinesweeperCell,
  MinesweeperDifficulty,
  MinesweeperGameStatus,
  MinesweeperHintResult,
  MinesweeperSavedGame,
  MinesweeperScreen,
  MinesweeperSettings,
  MinesweeperStats,
  TouchActionTool,
} from './MinesweeperTypes';

interface MinesweeperGameProps {
  globalSoundEnabled: boolean;
  isSectionActive?: boolean;
  onSyncGlobalSound: (enabled: boolean) => void;
  onPauseStateChange?: (paused: boolean) => void;
  onExitToHub: () => void;
}

const DIFF_LABELS: Record<MinesweeperDifficulty, string> = {
  beginner: 'Beginner · Dễ',
  intermediate: 'Intermediate · Trung bình',
  expert: 'Expert · Khó',
  master: 'Master · Chuyên gia',
  daily: 'Daily Challenge',
};

export const MinesweeperGame: React.FC<MinesweeperGameProps> = ({
  globalSoundEnabled,
  isSectionActive = true,
  onSyncGlobalSound,
  onPauseStateChange,
  onExitToHub,
}) => {
  const [settings, setSettings] = useState<MinesweeperSettings>(() => ({
    ...loadMinesweeperSettings(),
    soundEnabled: globalSoundEnabled,
  }));
  const [stats, setStats] = useState<MinesweeperStats>(() => loadMinesweeperStats());
  const [savedSnapshot, setSavedSnapshot] = useState<MinesweeperSavedGame | null>(() =>
    loadMinesweeperProgress()
  );

  const [screen, setScreen] = useState<MinesweeperScreen>('HOME');
  const [showDifficultySection, setShowDifficultySection] = useState<boolean>(true);

  // Active board state
  const [difficulty, setDifficulty] = useState<MinesweeperDifficulty>(
    settings.lastDifficulty
  );
  const [rows, setRows] = useState<number>(9);
  const [cols, setCols] = useState<number>(9);
  const [mines, setMines] = useState<number>(10);
  const [timeLimitSec, setTimeLimitSec] = useState<number | null>(null);
  const [allowHints, setAllowHints] = useState<boolean>(true);
  const [maxHints, setMaxHints] = useState<number | null>(5);
  const [dailyDateKey, setDailyDateKey] = useState<string | undefined>(undefined);
  const [dailySeed, setDailySeed] = useState<string | undefined>(undefined);
  const [firstClickDone, setFirstClickDone] = useState<boolean>(false);
  const [board, setBoard] = useState<MinesweeperCell[][]>([]);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [status, setStatus] = useState<MinesweeperGameStatus>('READY');
  const [lossReason, setLossReason] = useState<string | undefined>(undefined);

  // Interaction state
  const [touchTool, setTouchTool] = useState<TouchActionTool>('reveal');
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [activeHint, setActiveHint] = useState<MinesweeperHintResult | null>(null);
  const [resultSummary, setResultSummary] = useState<{
    score: number;
    isNewBestTime: boolean;
    isNewBestScore: boolean;
    newlyUnlocked: MinesweeperAchievementId[];
  } | null>(null);

  // Modals
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [statsOpen, setStatsOpen] = useState<boolean>(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [masterModalOpen, setMasterModalOpen] = useState<boolean>(false);

  // Fullscreen
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const supportsFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.documentElement.requestFullscreen);

  const dailyToday = useMemo(() => getDailyChallengeConfig(), []);
  const dailyTodayRecord = stats.dailyHistory[dailyToday.dateKey];

  // Keep sound engine synced
  useEffect(() => {
    setSettings((prev) => ({ ...prev, soundEnabled: globalSoundEnabled }));
    minesweeperSound.setEnabled(globalSoundEnabled);
  }, [globalSoundEnabled]);

  useEffect(() => {
    minesweeperSound.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  // Notify RelaxMenu when explicitly paused
  useEffect(() => {
    onPauseStateChange?.(screen === 'PLAYING' && status === 'PAUSED');
  }, [screen, status, onPauseStateChange]);

  // On mount: auto-restore ONLY if the player explicitly paused beforehand
  useEffect(() => {
    const saved = loadMinesweeperProgress();
    if (saved && saved.paused) {
      setDifficulty(saved.difficulty);
      setRows(saved.rows);
      setCols(saved.cols);
      setMines(saved.mines);
      setTimeLimitSec(saved.timeLimitSec);
      setAllowHints(saved.allowHints);
      setMaxHints(saved.maxHints);
      setDailyDateKey(saved.dailyDateKey);
      setDailySeed(
        saved.difficulty === 'daily' && saved.dailyDateKey
          ? getDailyChallengeConfig(saved.dailyDateKey).seed
          : undefined
      );
      setFirstClickDone(saved.firstClickDone);
      setBoard(saved.board);
      setElapsedSec(saved.elapsedSec);
      setHintsUsed(saved.hintsUsed);
      setStatus('PAUSED');
      setScreen('PLAYING');
    }
  }, []);

  // Persist active board progress
  useEffect(() => {
    if (screen !== 'PLAYING' || board.length === 0) return;
    if (status === 'WON' || status === 'LOST') {
      clearMinesweeperProgress();
      setSavedSnapshot(null);
      return;
    }
    if (firstClickDone || status === 'PAUSED') {
      const payload: MinesweeperSavedGame = {
        difficulty,
        rows,
        cols,
        mines,
        timeLimitSec,
        allowHints,
        maxHints,
        firstClickPolicy: settings.firstClickPolicy,
        firstClickDone,
        dailyDateKey,
        board,
        elapsedSec,
        hintsUsed,
        status: status === 'PAUSED' ? 'PAUSED' : firstClickDone ? 'PLAYING' : 'READY',
        paused: status === 'PAUSED',
        savedAt: new Date().toISOString(),
      };
      saveMinesweeperProgress(payload);
      setSavedSnapshot(payload);
    }
  }, [
    screen,
    board,
    status,
    difficulty,
    rows,
    cols,
    mines,
    timeLimitSec,
    allowHints,
    maxHints,
    settings.firstClickPolicy,
    firstClickDone,
    dailyDateKey,
    elapsedSec,
    hintsUsed,
  ]);

  // Metrics & live score
  const metrics = useMemo(() => countBoardMetrics(board), [board]);
  const remainingMinesCounter = mines - metrics.flaggedCount;
  const liveScore = useMemo(
    () =>
      calculateMinesweeperScore({
        difficulty,
        rows,
        cols,
        mines,
        elapsedSec,
        hintsUsed,
        revealedSafeCount: metrics.revealedSafeCount,
        won: status === 'WON',
      }),
    [difficulty, rows, cols, mines, elapsedSec, hintsUsed, metrics.revealedSafeCount, status]
  );

  // Start a new board
  const startNewGame = useCallback(
    (
      targetDiff: MinesweeperDifficulty,
      customMaster?: MasterCustomConfig
    ) => {
      let nextRows = 9;
      let nextCols = 9;
      let nextMines = 10;
      let nextTimeLimit: number | null = null;
      let nextAllowHints = true;
      let nextMaxHints: number | null = 5;
      let nextDailyDateKey: string | undefined;
      let nextSeed: string | undefined;

      if (targetDiff === 'beginner' || targetDiff === 'intermediate' || targetDiff === 'expert') {
        const preset = MINESWEEPER_DIFFICULTIES[targetDiff];
        nextRows = preset.rows;
        nextCols = preset.cols;
        nextMines = preset.mines;
        nextMaxHints = preset.maxHints;
      } else if (targetDiff === 'master') {
        const cfg = clampMasterConfig(
          customMaster ?? settings.masterConfig,
          settings.firstClickPolicy
        );
        nextRows = cfg.rows;
        nextCols = cfg.cols;
        nextMines = cfg.mines;
        nextTimeLimit = cfg.timeLimitSec;
        nextAllowHints = cfg.allowHints;
        nextMaxHints = cfg.allowHints ? 3 : 0;
      } else {
        const daily = getDailyChallengeConfig(getDailyChallengeDateKey());
        nextRows = daily.rows;
        nextCols = daily.cols;
        nextMines = daily.mines;
        nextMaxHints = daily.maxHints;
        nextDailyDateKey = daily.dateKey;
        nextSeed = daily.seed;
      }

      const freshBoard = createInitialBoard(nextRows, nextCols, nextMines, nextSeed);
      const nextSettings: MinesweeperSettings = {
        ...settings,
        lastDifficulty: targetDiff,
        masterConfig: customMaster
          ? clampMasterConfig(customMaster, settings.firstClickPolicy)
          : settings.masterConfig,
      };
      setSettings(nextSettings);
      saveMinesweeperSettings(nextSettings);

      setDifficulty(targetDiff);
      setRows(nextRows);
      setCols(nextCols);
      setMines(nextMines);
      setTimeLimitSec(nextTimeLimit);
      setAllowHints(nextAllowHints);
      setMaxHints(nextMaxHints);
      setDailyDateKey(nextDailyDateKey);
      setDailySeed(nextSeed);
      setBoard(freshBoard);
      setFirstClickDone(false);
      setElapsedSec(0);
      setHintsUsed(0);
      setStatus('READY');
      setLossReason(undefined);
      setActiveHint(null);
      setResultSummary(null);
      setTouchTool('reveal');
      setZoomPct(100);
      setScreen('PLAYING');
      clearMinesweeperProgress();
      setSavedSnapshot(null);
    },
    [settings]
  );

  const resumeSavedGame = useCallback(() => {
    const saved = loadMinesweeperProgress();
    if (!saved) return;
    setDifficulty(saved.difficulty);
    setRows(saved.rows);
    setCols(saved.cols);
    setMines(saved.mines);
    setTimeLimitSec(saved.timeLimitSec);
    setAllowHints(saved.allowHints);
    setMaxHints(saved.maxHints);
    setDailyDateKey(saved.dailyDateKey);
    setDailySeed(
      saved.difficulty === 'daily' && saved.dailyDateKey
        ? getDailyChallengeConfig(saved.dailyDateKey).seed
        : undefined
    );
    setFirstClickDone(saved.firstClickDone);
    setBoard(saved.board);
    setElapsedSec(saved.elapsedSec);
    setHintsUsed(saved.hintsUsed);
    setActiveHint(null);
    setResultSummary(null);
    setStatus(saved.firstClickDone ? 'PLAYING' : 'READY');
    setScreen('PLAYING');
  }, []);

  const finalizeOutcome = useCallback(
    (params: {
      won: boolean;
      finalBoard: MinesweeperCell[][];
      finalElapsedSec: number;
      reason?: string;
    }) => {
      const m = countBoardMetrics(params.finalBoard);
      const allFlaggedBeforeWin =
        params.won &&
        board.every((r) =>
          r.every((c) => (c.isMine ? c.mark === 'flag' : c.mark !== 'flag'))
        );

      const finalScore = calculateMinesweeperScore({
        difficulty,
        rows,
        cols,
        mines,
        elapsedSec: params.finalElapsedSec,
        hintsUsed,
        revealedSafeCount: m.revealedSafeCount,
        won: params.won,
      });

      const recorded = recordMinesweeperResult({
        difficulty,
        won: params.won,
        rows,
        cols,
        mines,
        timeSec: params.finalElapsedSec,
        score: finalScore,
        hintsUsed,
        allMinesCorrectlyFlaggedBeforeWin: allFlaggedBeforeWin,
        playerName: settings.playerName,
        dailyDateKey,
      });

      setStats(recorded.stats);
      setBoard(params.finalBoard);
      setStatus(params.won ? 'WON' : 'LOST');
      setLossReason(params.reason);
      setActiveHint(null);
      setResultSummary({
        score: finalScore,
        isNewBestTime: recorded.isNewBestTime,
        isNewBestScore: recorded.isNewBestScore,
        newlyUnlocked: recorded.newlyUnlockedAchievements,
      });
      clearMinesweeperProgress();
      setSavedSnapshot(null);

      if (params.won) {
        if (difficulty === 'daily') minesweeperSound.playDailyWin();
        else minesweeperSound.playWin();
      } else {
        minesweeperSound.playLose();
      }
    },
    [board, difficulty, rows, cols, mines, hintsUsed, settings.playerName, dailyDateKey]
  );

  // 1-second timer while actively playing (stops cleanly on READY, PAUSED, WON, LOST, modals, or hidden section)
  useEffect(() => {
    if (
      !isSectionActive ||
      screen !== 'PLAYING' ||
      status !== 'PLAYING' ||
      !firstClickDone ||
      guideOpen ||
      statsOpen ||
      leaderboardOpen ||
      settingsOpen ||
      masterModalOpen
    ) {
      return;
    }

    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (timeLimitSec !== null && next >= timeLimitSec) {
          finalizeOutcome({
            won: false,
            finalBoard: board,
            finalElapsedSec: timeLimitSec,
            reason: 'Hết thời gian giới hạn của bàn Master.',
          });
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [
    isSectionActive,
    screen,
    status,
    firstClickDone,
    timeLimitSec,
    board,
    guideOpen,
    statsOpen,
    leaderboardOpen,
    settingsOpen,
    masterModalOpen,
    finalizeOutcome,
  ]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const handleTriggerHint = useCallback(() => {
    if (screen !== 'PLAYING' || (status !== 'PLAYING' && status !== 'READY')) return;
    if (!allowHints) return;
    if (maxHints !== null && hintsUsed >= maxHints) return;

    if (!firstClickDone) {
      const centerR = Math.floor(rows / 2);
      const centerC = Math.floor(cols / 2);
      setActiveHint({
        kind: 'safe',
        target: { row: centerR, col: centerC },
        ruleName: 'Khởi đầu an toàn',
        reason: `Lượt đầu tiên luôn được bảo vệ an toàn. Bạn có thể mở ô (${centerR + 1}, ${centerC + 1}) ở trung tâm để mở rộng vùng thoáng.`,
      });
      minesweeperSound.playHint();
      return;
    }

    const deduction = findLogicalHint(board);
    setActiveHint(deduction);
    minesweeperSound.playHint();
    if (deduction.kind !== 'indeterminate') {
      setHintsUsed((h) => h + 1);
    }
  }, [screen, status, allowHints, maxHints, hintsUsed, firstClickDone, rows, cols, board]);

  // Keyboard shortcuts during active play
  useEffect(() => {
    if (!isSectionActive || screen !== 'PLAYING') return;
    if (guideOpen || statsOpen || leaderboardOpen || settingsOpen || masterModalOpen) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (status === 'PLAYING') setStatus('PAUSED');
        else if (status === 'PAUSED') setStatus('PLAYING');
      } else if (e.key === 'h' || e.key === 'H') {
        handleTriggerHint();
      } else if (e.key === 'f' || e.key === 'F') {
        setTouchTool((t) => (t === 'reveal' ? 'flag' : 'reveal'));
      } else if (e.key === 'r' || e.key === 'R') {
        startNewGame(difficulty);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isSectionActive,
    screen,
    status,
    guideOpen,
    statsOpen,
    leaderboardOpen,
    settingsOpen,
    masterModalOpen,
    difficulty,
    handleTriggerHint,
    startNewGame,
  ]);

  const handleCellPrimaryAction = useCallback(
    (row: number, col: number) => {
      if (status !== 'READY' && status !== 'PLAYING') return;
      const target = board[row]?.[col];
      if (!target) return;

      // Chord reveal when clicking an already revealed numbered cell
      if (target.revealed && target.adjacentMines > 0) {
        const res = chordRevealCell(board, row, col);
        if (res.hitMine) {
          finalizeOutcome({
            won: false,
            finalBoard: res.nextBoard,
            finalElapsedSec: elapsedSec,
            reason: 'Cắm cờ sai vị trí khiến thao tác mở nhanh chạm phải mìn!',
          });
          return;
        }
        if (res.newlyRevealedCount > 0) {
          setActiveHint(null);
          if (res.won) {
            finalizeOutcome({
              won: true,
              finalBoard: res.nextBoard,
              finalElapsedSec: elapsedSec,
            });
          } else {
            setBoard(res.nextBoard);
            if (res.usedFloodFill) minesweeperSound.playFloodReveal();
            else minesweeperSound.playReveal();
          }
        }
        return;
      }

      if (target.revealed || target.mark === 'flag') return;

      let workingBoard = board;
      if (!firstClickDone) {
        workingBoard = applyFirstClickSafety({
          board,
          row,
          col,
          policy: settings.firstClickPolicy,
          seed: dailySeed,
        });
        setFirstClickDone(true);
        setStatus('PLAYING');
      }

      const res = revealCell(workingBoard, row, col);
      setActiveHint(null);

      if (res.hitMine) {
        finalizeOutcome({
          won: false,
          finalBoard: res.nextBoard,
          finalElapsedSec: elapsedSec,
          reason: 'Bạn đã mở trúng ô chứa mìn.',
        });
        return;
      }

      if (res.won) {
        finalizeOutcome({
          won: true,
          finalBoard: res.nextBoard,
          finalElapsedSec: elapsedSec,
        });
        return;
      }

      setBoard(res.nextBoard);
      if (res.usedFloodFill) minesweeperSound.playFloodReveal();
      else minesweeperSound.playReveal();
    },
    [
      status,
      board,
      firstClickDone,
      settings.firstClickPolicy,
      dailySeed,
      elapsedSec,
      finalizeOutcome,
    ]
  );

  const handleCellSecondaryAction = useCallback(
    (row: number, col: number) => {
      if (status !== 'READY' && status !== 'PLAYING') return;
      const mode =
        touchTool === 'flag'
          ? 'flagOnly'
          : touchTool === 'question'
          ? 'questionOnly'
          : 'cycle';

      const res = toggleCellMark({
        board,
        row,
        col,
        mode,
        enableQuestionMark: settings.enableQuestionMark,
      });

      if (res.newMark !== null) {
        setBoard(res.nextBoard);
        setActiveHint(null);
        if (res.newMark === 'flag') minesweeperSound.playFlag();
        else if (res.newMark === 'question') minesweeperSound.playQuestion();
        else minesweeperSound.playUnflag();
      }
    },
    [status, touchTool, board, settings.enableQuestionMark]
  );

  const handleSaveSettings = (next: MinesweeperSettings) => {
    setSettings(next);
    saveMinesweeperSettings(next);
    minesweeperSound.setEnabled(next.soundEnabled);
    onSyncGlobalSound(next.soundEnabled);
    const curGlobal = loadGlobalRelaxSettings();
    saveGlobalRelaxSettings({
      ...curGlobal,
      soundEnabled: next.soundEnabled,
      playerName: next.playerName,
    });
  };

  const handleToggleFullscreen = () => {
    if (!supportsFullscreen) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void arenaRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  const hintsRemaining =
    maxHints === null ? null : Math.max(0, maxHints - hintsUsed);
  const remainingTimeCountdown =
    timeLimitSec !== null ? Math.max(0, timeLimitSec - elapsedSec) : null;

  return (
    <div
      ref={arenaRef}
      className="min-h-full rounded-2xl bg-[radial-gradient(ellipse_at_50%_20%,#112C4A_0%,#09192D_55%,#050E1A_100%)] text-slate-100 border border-sky-400/20 shadow-xl px-3 sm:px-5 py-4 flex flex-col gap-4 overflow-x-hidden"
    >
      {/* Top Bar */}
      <div className="w-full max-w-[1040px] mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) {
                void document.exitFullscreen().catch(() => {});
              }
              onExitToHub();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu Thư giãn</span>
          </button>

          {screen === 'PLAYING' && (
            <button
              type="button"
              onClick={() => {
                if (status === 'PLAYING' && firstClickDone) {
                  setStatus('PAUSED');
                }
                setScreen('HOME');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-sky-400/35 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Menu Dò Mìn</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Award className="w-3.5 h-3.5 text-amber-300" />
            <span>Thống kê</span>
          </button>
          <button
            type="button"
            onClick={() => setLeaderboardOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-amber-400/35 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-300" />
            <span>Bảng xếp hạng</span>
          </button>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-300" />
            <span>Hướng dẫn</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5 text-slate-300" />
            <span>Cài đặt</span>
          </button>
          {screen === 'PLAYING' && supportsFullscreen && (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              className="hidden sm:inline-flex items-center justify-center p-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* SCREEN 1: HOME SCREEN */}
      {screen === 'HOME' && (
        <div className="w-full max-w-[1040px] mx-auto space-y-5">
          {/* Hero Header */}
          <div className="rounded-2xl border border-sky-400/25 bg-gradient-to-br from-[#102945] via-[#0B1D33] to-[#071322] p-5 sm:p-6 shadow-xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <MinesweeperLogo className="w-14 h-14 shrink-0" />
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-amber-300 tracking-wide">
                    Chiến thuật · Logic · Bảo vệ lượt đầu thông minh
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white tracking-tight [text-wrap:balance]">
                    MINESWEEPER CLASSIC – DÒ MÌN
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                    Phân tích các con số để mở toàn bộ ô an toàn, cắm cờ chính xác vị trí mìn, chinh phục 5 chế độ chơi và 6 giao diện bàn cờ chuyên nghiệp.
                  </p>
                </div>
              </div>

              {/* Primary Home Actions */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => startNewGame(settings.lastDifficulty)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Chơi mới</span>
                </button>

                <button
                  type="button"
                  disabled={!savedSnapshot}
                  onClick={resumeSavedGame}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl border transition-colors whitespace-nowrap ${
                    savedSnapshot
                      ? 'border-emerald-400/45 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 cursor-pointer'
                      : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>
                    {savedSnapshot
                      ? `Tiếp tục (${formatTimeMMSS(savedSnapshot.elapsedSec)})`
                      : 'Tiếp tục'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowDifficultySection((v) => !v)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl border border-sky-400/35 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sliders className="w-4 h-4" />
                  <span>Chọn độ khó</span>
                </button>
              </div>
            </div>

            {/* Real Personal Summary Row */}
            <div className="mt-5 pt-4 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="rounded-xl bg-[#081524]/80 border border-white/10 px-3 py-2.5">
                <div className="text-[11px] font-bold text-slate-400">Tổng ván / Thắng</div>
                <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-white">
                  {stats.totalPlayed} / <span className="text-emerald-300">{stats.totalWins}</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#081524]/80 border border-white/10 px-3 py-2.5">
                <div className="text-[11px] font-bold text-slate-400">Tỷ lệ thắng</div>
                <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-sky-300">
                  {stats.totalPlayed > 0
                    ? `${Math.round((stats.totalWins / stats.totalPlayed) * 100)}%`
                    : '0%'}
                </div>
              </div>
              <div className="rounded-xl bg-[#081524]/80 border border-white/10 px-3 py-2.5">
                <div className="text-[11px] font-bold text-slate-400">Điểm cao nhất</div>
                <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-amber-300">
                  {stats.bestScore.toLocaleString('vi-VN')}
                </div>
              </div>
              <div className="rounded-xl bg-[#081524]/80 border border-white/10 px-3 py-2.5">
                <div className="text-[11px] font-bold text-slate-400">Thành tựu</div>
                <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-rose-300">
                  {Object.keys(stats.achievements).length}/{ACHIEVEMENT_CATALOG.length}
                </div>
              </div>
            </div>
          </div>

          {/* 5 Game Modes Selector */}
          {showDifficultySection && (
            <section aria-label="Hệ thống 5 chế độ chơi" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-sky-200">
                  Chọn chế độ chơi (5 Chế độ)
                </h2>
                <span className="text-xs text-slate-400">
                  Giao diện hiện tại: <strong className="text-white">{settings.theme}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {/* Beginner, Intermediate, Expert */}
                {(['beginner', 'intermediate', 'expert'] as const).map((id) => {
                  const cfg = MINESWEEPER_DIFFICULTIES[id];
                  const rec = stats.byDifficulty[id];
                  const Icon = id === 'beginner' ? Shield : id === 'intermediate' ? Zap : Swords;
                  const accent =
                    id === 'beginner'
                      ? 'border-emerald-400/35 hover:border-emerald-300/70'
                      : id === 'intermediate'
                      ? 'border-sky-400/35 hover:border-sky-300/70'
                      : 'border-rose-400/35 hover:border-rose-300/70';

                  return (
                    <div
                      key={id}
                      className={`rounded-2xl border ${accent} bg-[#0B1E33] p-4 flex flex-col justify-between gap-3 transition-colors`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white">
                            <Icon className="w-4 h-4 text-sky-300" />
                            <span>{cfg.label}</span>
                          </span>
                          <span className="font-mono text-xs font-bold text-amber-300">
                            {cfg.cols}×{cfg.rows} · {cfg.mines} mìn
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {cfg.description}
                        </p>
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-white/10">
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                          <span>Thắng: {rec.wins}/{rec.played}</span>
                          <span>
                            Kỷ lục:{' '}
                            <strong className="text-sky-300">
                              {rec.bestTimeSec !== null ? formatTimeMMSS(rec.bestTimeSec) : '--:--'}
                            </strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => startNewGame(id)}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-extrabold rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Chơi {cfg.shortLabel}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Master Custom Mode */}
                <div className="rounded-2xl border border-amber-400/35 hover:border-amber-300/70 bg-[#0B1E33] p-4 flex flex-col justify-between gap-3 transition-colors">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white">
                        <Crown className="w-4 h-4 text-amber-300" />
                        <span>Master · Chuyên gia</span>
                      </span>
                      <span className="font-mono text-xs font-bold text-amber-300">
                        {settings.masterConfig.cols}×{settings.masterConfig.rows} · {settings.masterConfig.mines} mìn
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Tùy chỉnh kích thước lưới, số lượng mìn, giới hạn thời gian và tắt gợi ý để thử thách bản thân.
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                      <span>
                        Thắng: {stats.byDifficulty.master.wins}/{stats.byDifficulty.master.played}
                      </span>
                      <span>
                        Gợi ý: {settings.masterConfig.allowHints ? 'Cho phép' : 'Tắt'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMasterModalOpen(true)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Tùy chỉnh &amp; Chơi Master</span>
                    </button>
                  </div>
                </div>

                {/* Daily Challenge */}
                <div className="md:col-span-2 rounded-2xl border border-red-400/35 hover:border-red-300/70 bg-gradient-to-r from-[#17213B] via-[#0F1E34] to-[#0B1B2E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-300">
                      <Calendar className="w-4 h-4 text-red-400" />
                      <span>Daily Challenge · {dailyToday.dateKey}</span>
                      <span>·</span>
                      <span className="text-sky-300">{dailyToday.label}</span>
                    </div>
                    <h3 className="text-base font-extrabold text-white">
                      Thử Thách Hằng Ngày ({dailyToday.cols}×{dailyToday.rows} · {dailyToday.mines} mìn)
                    </h3>
                    <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                      Mọi người chơi nhận cùng một bố cục mìn cố định trong ngày (theo múi giờ UTC+7). Ghi nhận thành tích thực tế và cạnh tranh thời gian hoàn thành nhanh nhất.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-300 tabular-nums pt-1">
                      <span>
                        Trạng thái hôm nay:{' '}
                        <strong className={dailyTodayRecord?.won ? 'text-emerald-300' : 'text-amber-300'}>
                          {dailyTodayRecord?.won ? 'Đã hoàn thành' : 'Chưa vượt qua'}
                        </strong>
                      </span>
                      {dailyTodayRecord?.bestTimeSec !== null &&
                        dailyTodayRecord?.bestTimeSec !== undefined && (
                          <span>
                            Kỷ lục ngày:{' '}
                            <strong className="text-sky-300">
                              {formatTimeMMSS(dailyTodayRecord.bestTimeSec)}
                            </strong>
                          </span>
                        )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => startNewGame('daily')}
                    className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-extrabold rounded-xl bg-red-500 hover:bg-red-400 text-white shadow-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Flame className="w-4 h-4" />
                    <span>{dailyTodayRecord?.won ? 'Chơi lại Daily' : 'Tham gia Daily'}</span>
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* SCREEN 2: ACTIVE GAMEPLAY */}
      {screen === 'PLAYING' && (
        <div className="w-full max-w-[1040px] mx-auto space-y-3.5">
          {/* HUD Bar above board */}
          <div className="rounded-2xl border border-sky-400/20 bg-[#081626]/95 p-3 sm:p-4 shadow-lg space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 font-bold text-sky-200">
                <span>{DIFF_LABELS[difficulty]}</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-slate-300">
                  {cols}×{rows} ({mines} mìn)
                </span>
                {dailyDateKey && (
                  <>
                    <span className="text-slate-500">·</span>
                    <span className="font-mono text-amber-300">{dailyDateKey}</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5 text-sky-300" />
                  <span>Đổi theme</span>
                </button>
              </div>
            </div>

            {/* 5 Numeric Telemetry Readouts */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div className="rounded-xl border border-white/10 bg-[#06111D] px-3 py-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                  <MineSvg className="w-4 h-4" />
                  <span>Mìn còn lại</span>
                </div>
                <span
                  className={`font-mono text-base font-extrabold tabular-nums ${
                    remainingMinesCounter < 0 ? 'text-red-400' : 'text-amber-300'
                  }`}
                >
                  {remainingMinesCounter}
                </span>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#06111D] px-3 py-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                  <FlagSvg className="w-4 h-4" />
                  <span>Cờ đã cắm</span>
                </div>
                <span className="font-mono text-base font-extrabold tabular-nums text-rose-300">
                  {metrics.flaggedCount}/{mines}
                </span>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#06111D] px-3 py-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                  <Timer className="w-4 h-4 text-sky-300" />
                  <span>{remainingTimeCountdown !== null ? 'Còn lại' : 'Thời gian'}</span>
                </div>
                <span
                  className={`font-mono text-base font-extrabold tabular-nums ${
                    remainingTimeCountdown !== null && remainingTimeCountdown <= 20
                      ? 'text-red-400'
                      : 'text-sky-300'
                  }`}
                >
                  {formatTimeMMSS(
                    remainingTimeCountdown !== null ? remainingTimeCountdown : elapsedSec
                  )}
                </span>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#06111D] px-3 py-2 flex items-center justify-between">
                <div className="text-[11px] font-bold text-slate-400">Tiến độ</div>
                <span className="font-mono text-sm font-extrabold tabular-nums text-emerald-300">
                  {metrics.revealedSafeCount}/{metrics.totalSafeCells} ({metrics.progressPct}%)
                </span>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#06111D] px-3 py-2 flex items-center justify-between col-span-2 sm:col-span-1">
                <div className="text-[11px] font-bold text-slate-400">Điểm</div>
                <span className="font-mono text-base font-extrabold tabular-nums text-white">
                  {liveScore.toLocaleString('vi-VN')}
                </span>
              </div>
            </div>

            {/* Primary Gameplay Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => startNewGame(difficulty)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Chơi lại</span>
                </button>

                <button
                  type="button"
                  disabled={status === 'WON' || status === 'LOST'}
                  onClick={() =>
                    setStatus((s) => (s === 'PAUSED' ? (firstClickDone ? 'PLAYING' : 'READY') : 'PAUSED'))
                  }
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors ${
                    status === 'WON' || status === 'LOST'
                      ? 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                      : status === 'PAUSED'
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer'
                      : 'border-white/15 bg-white/10 hover:bg-white/15 text-white cursor-pointer'
                  }`}
                >
                  {status === 'PAUSED' ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Tiếp tục</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Tạm dừng</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={
                    !allowHints ||
                    status === 'PAUSED' ||
                    status === 'WON' ||
                    status === 'LOST' ||
                    (hintsRemaining !== null && hintsRemaining <= 0)
                  }
                  onClick={handleTriggerHint}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors ${
                    !allowHints ||
                    status === 'PAUSED' ||
                    status === 'WON' ||
                    status === 'LOST' ||
                    (hintsRemaining !== null && hintsRemaining <= 0)
                      ? 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                      : 'border-amber-400/40 bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 cursor-pointer'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>
                    {!allowHints
                      ? 'Không có gợi ý'
                      : hintsRemaining !== null
                      ? `Gợi ý (${hintsRemaining})`
                      : 'Gợi ý thông minh'}
                  </span>
                </button>
              </div>

              <div className="text-[11px] font-semibold text-slate-400">
                {!firstClickDone
                  ? `Nhấn ô bất kỳ để bắt đầu (${
                      settings.firstClickPolicy === 'zero'
                        ? 'Mở rộng an toàn'
                        : 'Ô đầu an toàn'
                    })`
                  : status === 'PAUSED'
                  ? 'Đồng hồ đã dừng'
                  : `Đã dùng ${hintsUsed} gợi ý`}
              </div>
            </div>
          </div>

          {/* Smart Logical Hint Explanation Banner */}
          {activeHint && (
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                activeHint.kind === 'safe'
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                  : activeHint.kind === 'mine'
                  ? 'border-amber-400/45 bg-amber-500/15 text-amber-100'
                  : 'border-sky-400/35 bg-sky-500/15 text-sky-100'
              }`}
            >
              <div className="space-y-0.5">
                <div className="font-extrabold">
                  {activeHint.ruleName}
                  {activeHint.target && (
                    <span className="ml-2 font-mono">
                      → Ô ({activeHint.target.row + 1}, {activeHint.target.col + 1})
                    </span>
                  )}
                </div>
                <p className="text-slate-200/95 leading-relaxed">{activeHint.reason}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveHint(null)}
                className="shrink-0 self-end sm:self-center px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold cursor-pointer"
              >
                Ẩn gợi ý
              </button>
            </div>
          )}

          {/* Board Grid */}
          <MinesweeperBoard
            board={board}
            themeId={settings.theme}
            status={status}
            animationsEnabled={settings.animationsEnabled}
            enableQuestionMark={settings.enableQuestionMark}
            touchTool={touchTool}
            zoomPct={zoomPct}
            activeHint={activeHint}
            onChangeTouchTool={setTouchTool}
            onChangeZoomPct={setZoomPct}
            onCellPrimaryAction={handleCellPrimaryAction}
            onCellSecondaryAction={handleCellSecondaryAction}
            onResume={() => setStatus(firstClickDone ? 'PLAYING' : 'READY')}
            onRestart={() => startNewGame(difficulty)}
            onOpenSettings={() => setSettingsOpen(true)}
            onExitToMenu={() => setScreen('HOME')}
          />

          {/* Win / Loss Inline Summary Banner + Result Actions */}
          {(status === 'WON' || status === 'LOST') && (
            <div
              role="region"
              aria-label="Kết quả ván chơi"
              className={`rounded-2xl border p-5 shadow-xl space-y-4 ${
                status === 'WON'
                  ? 'border-emerald-400/45 bg-gradient-to-br from-emerald-950/60 via-[#0B1E32] to-[#081524]'
                  : 'border-red-400/45 bg-gradient-to-br from-red-950/50 via-[#0B1E32] to-[#081524]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div
                    className={`text-xs font-extrabold uppercase tracking-wider ${
                      status === 'WON' ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    {status === 'WON' ? 'Hoàn thành bàn chơi' : 'Trò chơi kết thúc'}
                  </div>
                  <h3 className="text-xl font-extrabold font-display text-white">
                    {status === 'WON'
                      ? 'Chiến thắng! Bạn đã giải mã toàn bộ mìn'
                      : 'Thất bại! Quả mìn đã phát nổ'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {status === 'WON'
                      ? `Thời gian: ${formatTimeMMSS(elapsedSec)} · Điểm: ${(
                          resultSummary?.score ?? liveScore
                        ).toLocaleString('vi-VN')} · Gợi ý đã dùng: ${hintsUsed}`
                      : lossReason || 'Hãy thử lại để chinh phục bàn chơi này.'}
                  </p>
                  {resultSummary && status === 'WON' && (
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-bold">
                      {resultSummary.isNewBestTime && (
                        <span className="text-sky-300">Kỷ lục thời gian mới!</span>
                      )}
                      {resultSummary.isNewBestScore && (
                        <span className="text-amber-300">Điểm cao nhất mới!</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startNewGame(difficulty)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Chơi lại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeaderboardOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-amber-400/35 bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Bảng xếp hạng</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('HOME')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-white cursor-pointer"
                  >
                    <span>Menu chính</span>
                  </button>
                </div>
              </div>

              {/* Newly unlocked achievements */}
              {resultSummary && resultSummary.newlyUnlocked.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="text-xs font-extrabold text-amber-300">
                    Thành tựu mới mở khóa:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {resultSummary.newlyUnlocked.map((achId) => {
                      const def = ACHIEVEMENT_CATALOG.find((a) => a.id === achId);
                      if (!def) return null;
                      return (
                        <div
                          key={achId}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 text-xs text-white"
                        >
                          <AchievementBadgeIcon id={achId} unlocked />
                          <span className="font-bold">{def.title}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <MinesweeperGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      <MinesweeperStatsModal
        open={statsOpen}
        stats={stats}
        onClose={() => setStatsOpen(false)}
      />
      <MinesweeperLeaderboardModal
        open={leaderboardOpen}
        stats={stats}
        initialTab={difficulty}
        onClose={() => setLeaderboardOpen(false)}
      />
      <MinesweeperSettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
      <MinesweeperMasterModal
        open={masterModalOpen}
        initialConfig={settings.masterConfig}
        firstClickPolicy={settings.firstClickPolicy}
        onClose={() => setMasterModalOpen(false)}
        onStart={(cfg) => {
          setMasterModalOpen(false);
          startNewGame('master', cfg);
        }}
      />
    </div>
  );
};
