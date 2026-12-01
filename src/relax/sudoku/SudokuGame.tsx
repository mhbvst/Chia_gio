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
  Eraser,
  Lightbulb,
  Maximize2,
  Minimize2,
  Pause,
  Pencil,
  Play,
  Redo2,
  RotateCcw,
  Settings,
  Sparkles,
  Trash2,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { loadGlobalRelaxSettings, saveGlobalRelaxSettings } from '../GameStorage';
import { SudokuBoard } from './SudokuBoard';
import {
  calculateSudokuScore,
  cloneNotes,
  cloneValues,
  computeAutoCandidateNotes,
  createEmptyNotesGrid,
  findSmartSudokuHint,
  formatSudokuTime,
  generateSudokuPuzzle,
  getDailySudokuSeed,
  getSudokuDailyDateKey,
  removeDigitFromRelatedNotes,
  SUDOKU_DIFFICULTIES,
  toggleNoteDigit,
  validateSudokuGrid,
} from './SudokuEngine';
import { SudokuAchievementIcon, SudokuLogo } from './SudokuIcons';
import {
  SudokuAchievementsModal,
  SudokuDailyModal,
  SudokuGuideModal,
  SudokuLeaderboardModal,
  SudokuSettingsModal,
  SudokuStatsModal,
} from './SudokuModals';
import { sudokuSound } from './SudokuSound';
import {
  clearSudokuProgress,
  loadSudokuProgress,
  loadSudokuSettings,
  loadSudokuStats,
  recordSudokuCompletion,
  saveSudokuProgress,
  saveSudokuSettings,
  SUDOKU_ACHIEVEMENTS,
} from './SudokuStorage';
import { SUDOKU_THEMES } from './SudokuThemes';
import type {
  SudokuAchievementId,
  SudokuDifficulty,
  SudokuGameStatus,
  SudokuHintResult,
  SudokuHistorySnapshot,
  SudokuSavedGame,
  SudokuScreen,
  SudokuSettings,
  SudokuStats,
  SudokuTimeMode,
} from './SudokuTypes';

interface SudokuGameProps {
  globalSoundEnabled: boolean;
  isSectionActive?: boolean;
  onSyncGlobalSound: (enabled: boolean) => void;
  onPauseStateChange?: (paused: boolean) => void;
  onExitToHub: () => void;
}

const DIFF_ORDER: SudokuDifficulty[] = ['easy', 'medium', 'hard', 'expert', 'master'];

const TIME_MODES: { id: SudokuTimeMode; label: string; desc: string }[] = [
  { id: 'unlimited', label: 'Không giới hạn', desc: 'Thoải mái suy luận theo nhịp riêng' },
  { id: 'timed', label: 'Đếm ngược chuẩn', desc: 'Giới hạn thời gian tiêu chuẩn theo cấp độ' },
  { id: 'speed', label: 'Tốc độ (Speed)', desc: 'Thử thách hoàn thành trước mốc tốc độ' },
];

export const SudokuGame: React.FC<SudokuGameProps> = ({
  globalSoundEnabled,
  isSectionActive = true,
  onSyncGlobalSound,
  onPauseStateChange,
  onExitToHub,
}) => {
  const [settings, setSettings] = useState<SudokuSettings>(() => ({
    ...loadSudokuSettings(),
    soundEnabled: globalSoundEnabled,
  }));
  const [stats, setStats] = useState<SudokuStats>(() => loadSudokuStats());
  const [savedSnapshot, setSavedSnapshot] = useState<SudokuSavedGame | null>(() =>
    loadSudokuProgress()
  );

  const [screen, setScreen] = useState<SudokuScreen>('HOME');
  const [showDifficultySection, setShowDifficultySection] = useState<boolean>(true);
  const [selectedDifficulty, setSelectedDifficulty] = useState<SudokuDifficulty>(
    settings.lastDifficulty
  );
  const [selectedTimeMode, setSelectedTimeMode] = useState<SudokuTimeMode>(
    settings.lastTimeMode
  );

  // Active game board state
  const [puzzle, setPuzzle] = useState<number[][]>(() =>
    Array.from({ length: 9 }, () => Array(9).fill(0))
  );
  const [solution, setSolution] = useState<number[][]>(() =>
    Array.from({ length: 9 }, () => Array(9).fill(0))
  );
  const [values, setValues] = useState<number[][]>(() =>
    Array.from({ length: 9 }, () => Array(9).fill(0))
  );
  const [notes, setNotes] = useState<number[][][]>(() => createEmptyNotesGrid());
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>(settings.lastDifficulty);
  const [timeMode, setTimeMode] = useState<SudokuTimeMode>(settings.lastTimeMode);
  const [timeLimitSec, setTimeLimitSec] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [maxHints, setMaxHints] = useState<number | null>(5);
  const [undoCount, setUndoCount] = useState<number>(0);
  const [undoStack, setUndoStack] = useState<SudokuHistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<SudokuHistorySnapshot[]>([]);
  const [firstMoveDone, setFirstMoveDone] = useState<boolean>(false);
  const [isDaily, setIsDaily] = useState<boolean>(false);
  const [dailyDateKey, setDailyDateKey] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<SudokuGameStatus>('READY');

  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>({
    row: 4,
    col: 4,
  });
  const [notesMode, setNotesMode] = useState<boolean>(false);
  const [activeHint, setActiveHint] = useState<SudokuHintResult | null>(null);
  const [newlyUnlocked, setNewlyUnlocked] = useState<SudokuAchievementId[]>([]);
  const [completionSummary, setCompletionSummary] = useState<{
    score: number;
    isNewBestScore: boolean;
    isNewBestTime: boolean;
  } | null>(null);

  // Modals & fullscreen
  const [showGuide, setShowGuide] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const resultRecordedRef = useRef<boolean>(false);

  const supportsFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.documentElement.requestFullscreen);

  const dailyTodayKey = useMemo(() => getSudokuDailyDateKey(), []);
  const dailyTodayRecord = stats.dailyHistory[dailyTodayKey];

  // Sync sound engine with global sound prop
  useEffect(() => {
    setSettings((prev) => ({ ...prev, soundEnabled: globalSoundEnabled }));
    sudokuSound.setEnabled(globalSoundEnabled);
  }, [globalSoundEnabled]);

  useEffect(() => {
    sudokuSound.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  // Notify RelaxMenu when explicitly paused
  useEffect(() => {
    onPauseStateChange?.(screen === 'PLAYING' && status === 'PAUSED');
  }, [screen, status, onPauseStateChange]);

  // On mount: auto-restore ONLY if the player explicitly paused beforehand
  useEffect(() => {
    const saved = loadSudokuProgress();
    if (saved && saved.paused) {
      setPuzzle(saved.puzzle);
      setSolution(saved.solution);
      setValues(saved.values);
      setNotes(saved.notes);
      setDifficulty(saved.difficulty);
      setTimeMode(saved.timeMode);
      setTimeLimitSec(saved.timeLimitSec);
      setElapsedSec(saved.elapsedSec);
      setMistakes(saved.mistakes);
      setHintsUsed(saved.hintsUsed);
      setMaxHints(saved.maxHints);
      setUndoCount(saved.undoCount);
      setUndoStack(saved.undoStack);
      setRedoStack(saved.redoStack);
      setFirstMoveDone(saved.firstMoveDone);
      setIsDaily(saved.isDaily);
      setDailyDateKey(saved.dailyDateKey);
      setStatus('PAUSED');
      setScreen('PLAYING');
      resultRecordedRef.current = false;
    }
  }, []);

  // Fullscreen change listener
  useEffect(() => {
    const handler = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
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

  // Update settings & sync sound if changed
  const handleUpdateSettings = useCallback(
    (next: SudokuSettings) => {
      setSettings(next);
      saveSudokuSettings(next);
      sudokuSound.setEnabled(next.soundEnabled);
      if (next.soundEnabled !== globalSoundEnabled) {
        onSyncGlobalSound(next.soundEnabled);
        const curGlobal = loadGlobalRelaxSettings();
        saveGlobalRelaxSettings({ ...curGlobal, soundEnabled: next.soundEnabled });
      }
    },
    [globalSoundEnabled, onSyncGlobalSound]
  );

  // Validation derived state
  const strictValidation = useMemo(
    () => validateSudokuGrid(values, { strictSolution: solution }),
    [values, solution]
  );
  const ruleValidation = useMemo(() => validateSudokuGrid(values), [values]);

  const displayedConflictKeys = useMemo(() => {
    if (!settings.errorCheckingEnabled) return new Set<string>();
    return settings.strictSolutionCheck
      ? strictValidation.conflictKeys
      : ruleValidation.conflictKeys;
  }, [
    settings.errorCheckingEnabled,
    settings.strictSolutionCheck,
    strictValidation.conflictKeys,
    ruleValidation.conflictKeys,
  ]);

  const digitCounts = useMemo(() => {
    const counts = Array(10).fill(0) as number[];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const v = values[r]?.[c] ?? 0;
        if (v >= 1 && v <= 9) counts[v]++;
      }
    }
    return counts;
  }, [values]);

  const liveScore = useMemo(
    () =>
      calculateSudokuScore({
        difficulty,
        elapsedSec,
        mistakes,
        hintsUsed,
        undoCount,
        isDaily,
        completed: status === 'WON',
      }),
    [difficulty, elapsedSec, mistakes, hintsUsed, undoCount, isDaily, status]
  );

  // Persist active board progress
  useEffect(() => {
    if (screen !== 'PLAYING' || puzzle.length === 0) return;
    if (status === 'WON' || status === 'TIME_UP') {
      clearSudokuProgress();
      setSavedSnapshot(null);
      return;
    }
    if (firstMoveDone || status === 'PAUSED') {
      const payload: SudokuSavedGame = {
        puzzle,
        solution,
        values,
        notes,
        difficulty,
        timeMode,
        timeLimitSec,
        elapsedSec,
        mistakes,
        hintsUsed,
        maxHints,
        undoCount,
        undoStack: undoStack.slice(-50),
        redoStack: redoStack.slice(-50),
        firstMoveDone,
        isDaily,
        dailyDateKey,
        status: status === 'PAUSED' ? 'PAUSED' : firstMoveDone ? 'PLAYING' : 'READY',
        paused: status === 'PAUSED',
        savedAt: new Date().toISOString(),
      };
      saveSudokuProgress(payload);
      setSavedSnapshot(payload);
    }
  }, [
    screen,
    puzzle,
    solution,
    values,
    notes,
    difficulty,
    timeMode,
    timeLimitSec,
    elapsedSec,
    mistakes,
    hintsUsed,
    maxHints,
    undoCount,
    undoStack,
    redoStack,
    firstMoveDone,
    isDaily,
    dailyDateKey,
    status,
  ]);

  // Finish handler (WON or TIME_UP)
  const finalizeGame = useCallback(
    (
      outcome: 'WON' | 'TIME_UP',
      finalElapsedSec: number,
      finalMistakes: number,
      finalHintsUsed: number,
      finalUndoCount: number
    ) => {
      if (resultRecordedRef.current) return;
      resultRecordedRef.current = true;

      const finalScore = calculateSudokuScore({
        difficulty,
        elapsedSec: finalElapsedSec,
        mistakes: finalMistakes,
        hintsUsed: finalHintsUsed,
        undoCount: finalUndoCount,
        isDaily,
        completed: outcome === 'WON',
      });

      const res = recordSudokuCompletion({
        difficulty,
        completed: outcome === 'WON',
        timeSec: finalElapsedSec,
        mistakes: finalMistakes,
        hintsUsed: finalHintsUsed,
        score: finalScore,
        playerName: settings.playerName,
        isDaily,
        dailyDateKey,
      });

      setStats(res.stats);
      setNewlyUnlocked(res.newlyUnlocked);
      setCompletionSummary({
        score: finalScore,
        isNewBestScore: res.isNewBestScore,
        isNewBestTime: res.isNewBestTime,
      });
      setStatus(outcome);
      clearSudokuProgress();
      setSavedSnapshot(null);

      if (outcome === 'WON') sudokuSound.playWin();
      else sudokuSound.playConflict();
    },
    [difficulty, isDaily, dailyDateKey, settings.playerName]
  );

  // Game clock
  useEffect(() => {
    if (
      screen !== 'PLAYING' ||
      !isSectionActive ||
      status !== 'PLAYING' ||
      showGuide ||
      showStats ||
      showAchievements ||
      showLeaderboard ||
      showSettings ||
      showDailyModal
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (timeLimitSec !== null && next >= timeLimitSec) {
          window.clearInterval(timer);
          finalizeGame('TIME_UP', timeLimitSec, mistakes, hintsUsed, undoCount);
          return timeLimitSec;
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    screen,
    isSectionActive,
    status,
    timeLimitSec,
    mistakes,
    hintsUsed,
    undoCount,
    showGuide,
    showStats,
    showAchievements,
    showLeaderboard,
    showSettings,
    showDailyModal,
    finalizeGame,
  ]);

  // Start new puzzle
  const startNewGame = useCallback(
    (
      targetDiff: SudokuDifficulty,
      targetTimeMode: SudokuTimeMode,
      dailyMode = false
    ) => {
      const cfg = SUDOKU_DIFFICULTIES[targetDiff];
      const dk = dailyMode ? getSudokuDailyDateKey() : undefined;
      const seed = dailyMode && dk ? getDailySudokuSeed(dk, targetDiff) : undefined;
      const generated = generateSudokuPuzzle(targetDiff, seed);

      const nextLimit =
        targetTimeMode === 'timed'
          ? cfg.timedLimitSec
          : targetTimeMode === 'speed'
          ? cfg.speedLimitSec
          : null;

      const updatedSettings: SudokuSettings = {
        ...settings,
        lastDifficulty: targetDiff,
        lastTimeMode: targetTimeMode,
      };
      setSettings(updatedSettings);
      saveSudokuSettings(updatedSettings);

      setSelectedDifficulty(targetDiff);
      setSelectedTimeMode(targetTimeMode);
      setPuzzle(generated.puzzle);
      setSolution(generated.solution);
      setValues(cloneValues(generated.puzzle));
      setNotes(createEmptyNotesGrid());
      setDifficulty(targetDiff);
      setTimeMode(targetTimeMode);
      setTimeLimitSec(nextLimit);
      setElapsedSec(0);
      setMistakes(0);
      setHintsUsed(0);
      setMaxHints(cfg.maxHints);
      setUndoCount(0);
      setUndoStack([]);
      setRedoStack([]);
      setFirstMoveDone(false);
      setIsDaily(dailyMode);
      setDailyDateKey(dk);
      setStatus('READY');
      setSelectedCell({ row: 4, col: 4 });
      setNotesMode(false);
      setActiveHint(null);
      setNewlyUnlocked([]);
      setCompletionSummary(null);
      resultRecordedRef.current = false;
      clearSudokuProgress();
      setSavedSnapshot(null);
      setScreen('PLAYING');
      sudokuSound.playSelect();
    },
    [settings]
  );

  // Resume saved snapshot from HOME
  const handleContinueSaved = useCallback(() => {
    const saved = loadSudokuProgress();
    if (!saved) return;
    setPuzzle(saved.puzzle);
    setSolution(saved.solution);
    setValues(saved.values);
    setNotes(saved.notes);
    setDifficulty(saved.difficulty);
    setTimeMode(saved.timeMode);
    setTimeLimitSec(saved.timeLimitSec);
    setElapsedSec(saved.elapsedSec);
    setMistakes(saved.mistakes);
    setHintsUsed(saved.hintsUsed);
    setMaxHints(saved.maxHints);
    setUndoCount(saved.undoCount);
    setUndoStack(saved.undoStack);
    setRedoStack(saved.redoStack);
    setFirstMoveDone(saved.firstMoveDone);
    setIsDaily(saved.isDaily);
    setDailyDateKey(saved.dailyDateKey);
    setStatus(saved.firstMoveDone ? 'PLAYING' : 'READY');
    setActiveHint(null);
    setNewlyUnlocked([]);
    setCompletionSummary(null);
    resultRecordedRef.current = false;
    setScreen('PLAYING');
    sudokuSound.playSelect();
  }, []);

  const pushSnapshot = useCallback(
    (curValues: number[][], curNotes: number[][][]) => {
      setUndoStack((prev) => [
        ...prev.slice(-49),
        { values: cloneValues(curValues), notes: cloneNotes(curNotes) },
      ]);
      setRedoStack([]);
    },
    []
  );

  const ensurePlayingStatus = useCallback(() => {
    if (!firstMoveDone) setFirstMoveDone(true);
    if (status === 'READY') setStatus('PLAYING');
  }, [firstMoveDone, status]);

  // Input digit (normal or note)
  const handleInputDigit = useCallback(
    (digit: number) => {
      if (
        screen !== 'PLAYING' ||
        status === 'PAUSED' ||
        status === 'WON' ||
        status === 'TIME_UP' ||
        !selectedCell
      ) {
        return;
      }
      const { row, col } = selectedCell;
      if (puzzle[row]?.[col] !== 0) return; // Given clue is immutable

      ensurePlayingStatus();
      setActiveHint(null);

      if (notesMode) {
        if (values[row][col] !== 0) return;
        pushSnapshot(values, notes);
        setNotes((prev) => toggleNoteDigit(prev, row, col, digit));
        sudokuSound.playNote();
        return;
      }

      if (values[row][col] === digit) return;
      pushSnapshot(values, notes);

      const nextValues = cloneValues(values);
      nextValues[row][col] = digit;

      const nextNotes = settings.autoRemoveNotes
        ? removeDigitFromRelatedNotes(notes, row, col, digit)
        : cloneNotes(notes);
      nextNotes[row][col] = [];

      setValues(nextValues);
      setNotes(nextNotes);

      const checkStrict = validateSudokuGrid(nextValues, { strictSolution: solution });
      const checkRule = validateSudokuGrid(nextValues);
      const cellKey = `${row}:${col}`;

      const isError = settings.errorCheckingEnabled
        ? settings.strictSolutionCheck
          ? checkStrict.conflictKeys.has(cellKey)
          : checkRule.conflictKeys.has(cellKey)
        : false;

      let nextMistakes = mistakes;
      if (isError || (solution[row]?.[col] !== 0 && digit !== solution[row][col])) {
        if (settings.errorCheckingEnabled) {
          nextMistakes = mistakes + 1;
          setMistakes(nextMistakes);
          sudokuSound.playConflict();
        } else {
          sudokuSound.playPlace();
        }
      } else {
        sudokuSound.playPlace();
      }

      if (checkStrict.matchesSolution) {
        finalizeGame('WON', elapsedSec, nextMistakes, hintsUsed, undoCount);
      }
    },
    [
      screen,
      status,
      selectedCell,
      puzzle,
      ensurePlayingStatus,
      notesMode,
      values,
      notes,
      pushSnapshot,
      settings.autoRemoveNotes,
      settings.errorCheckingEnabled,
      settings.strictSolutionCheck,
      solution,
      mistakes,
      elapsedSec,
      hintsUsed,
      undoCount,
      finalizeGame,
    ]
  );

  const handleEraseCell = useCallback(() => {
    if (
      screen !== 'PLAYING' ||
      status === 'PAUSED' ||
      status === 'WON' ||
      status === 'TIME_UP' ||
      !selectedCell
    ) {
      return;
    }
    const { row, col } = selectedCell;
    if (puzzle[row]?.[col] !== 0) return;
    if (values[row][col] === 0 && notes[row][col].length === 0) return;

    ensurePlayingStatus();
    setActiveHint(null);
    pushSnapshot(values, notes);

    const nextValues = cloneValues(values);
    nextValues[row][col] = 0;
    const nextNotes = cloneNotes(notes);
    nextNotes[row][col] = [];

    setValues(nextValues);
    setNotes(nextNotes);
    sudokuSound.playErase();
  }, [screen, status, selectedCell, puzzle, values, notes, ensurePlayingStatus, pushSnapshot]);

  const handleClearCellNotes = useCallback(() => {
    if (
      screen !== 'PLAYING' ||
      status === 'PAUSED' ||
      status === 'WON' ||
      status === 'TIME_UP' ||
      !selectedCell
    ) {
      return;
    }
    const { row, col } = selectedCell;
    if (puzzle[row]?.[col] !== 0 || notes[row][col].length === 0) return;
    ensurePlayingStatus();
    pushSnapshot(values, notes);
    const nextNotes = cloneNotes(notes);
    nextNotes[row][col] = [];
    setNotes(nextNotes);
    sudokuSound.playErase();
  }, [screen, status, selectedCell, puzzle, values, notes, ensurePlayingStatus, pushSnapshot]);

  const handleClearAllNotes = useCallback(() => {
    if (screen !== 'PLAYING' || status === 'PAUSED' || status === 'WON' || status === 'TIME_UP') {
      return;
    }
    const hasAny = notes.some((r) => r.some((c) => c.length > 0));
    if (!hasAny) return;
    ensurePlayingStatus();
    pushSnapshot(values, notes);
    setNotes(createEmptyNotesGrid());
    sudokuSound.playErase();
  }, [screen, status, notes, ensurePlayingStatus, pushSnapshot, values]);

  const handleAutoFillNotes = useCallback(() => {
    if (screen !== 'PLAYING' || status === 'PAUSED' || status === 'WON' || status === 'TIME_UP') {
      return;
    }
    ensurePlayingStatus();
    pushSnapshot(values, notes);
    setNotes(computeAutoCandidateNotes(values));
    sudokuSound.playNote();
  }, [screen, status, ensurePlayingStatus, pushSnapshot, values, notes]);

  const handleUndo = useCallback(() => {
    if (
      screen !== 'PLAYING' ||
      status === 'PAUSED' ||
      status === 'WON' ||
      status === 'TIME_UP' ||
      undoStack.length === 0
    ) {
      return;
    }
    const prevSnap = undoStack[undoStack.length - 1];
    setRedoStack((prev) => [
      ...prev.slice(-49),
      { values: cloneValues(values), notes: cloneNotes(notes) },
    ]);
    setUndoStack((prev) => prev.slice(0, -1));
    setValues(cloneValues(prevSnap.values));
    setNotes(cloneNotes(prevSnap.notes));
    setUndoCount((c) => c + 1);
    setActiveHint(null);
    sudokuSound.playUndo();
  }, [screen, status, undoStack, values, notes]);

  const handleRedo = useCallback(() => {
    if (
      screen !== 'PLAYING' ||
      status === 'PAUSED' ||
      status === 'WON' ||
      status === 'TIME_UP' ||
      redoStack.length === 0
    ) {
      return;
    }
    const nextSnap = redoStack[redoStack.length - 1];
    setUndoStack((prev) => [
      ...prev.slice(-49),
      { values: cloneValues(values), notes: cloneNotes(notes) },
    ]);
    setRedoStack((prev) => prev.slice(0, -1));
    setValues(cloneValues(nextSnap.values));
    setNotes(cloneNotes(nextSnap.notes));
    setActiveHint(null);
    sudokuSound.playRedo();
  }, [screen, status, redoStack, values, notes]);

  const handleHint = useCallback(() => {
    if (screen !== 'PLAYING' || status === 'PAUSED' || status === 'WON' || status === 'TIME_UP') {
      return;
    }
    if (maxHints !== null && hintsUsed >= maxHints) {
      setActiveHint({
        found: false,
        techniqueLabel: 'Đã hết lượt gợi ý',
        explanation: `Cấp độ này giới hạn tối đa ${maxHints} lượt gợi ý mỗi ván.`,
      });
      return;
    }
    ensurePlayingStatus();
    const res = findSmartSudokuHint(values);
    setActiveHint(res);
    if (res.found && res.row !== undefined && res.col !== undefined) {
      setSelectedCell({ row: res.row, col: res.col });
      setHintsUsed((h) => h + 1);
      sudokuSound.playHint();
    } else {
      sudokuSound.playConflict();
    }
  }, [screen, status, maxHints, hintsUsed, ensurePlayingStatus, values]);

  const handleTogglePause = useCallback(() => {
    if (screen !== 'PLAYING' || status === 'WON' || status === 'TIME_UP') return;
    if (status === 'PAUSED') {
      setStatus(firstMoveDone ? 'PLAYING' : 'READY');
      sudokuSound.playSelect();
    } else {
      setStatus('PAUSED');
      sudokuSound.playSelect();
    }
  }, [screen, status, firstMoveDone]);

  // Keyboard support
  useEffect(() => {
    if (screen !== 'PLAYING' || !isSectionActive) return;
    const anyModalOpen =
      showGuide ||
      showStats ||
      showAchievements ||
      showLeaderboard ||
      showSettings ||
      showDailyModal;
    if (anyModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        handleTogglePause();
        return;
      }

      if (status === 'PAUSED' || status === 'WON' || status === 'TIME_UP') return;

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        handleInputDigit(Number(e.key));
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        handleEraseCell();
        return;
      }
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setNotesMode((m) => !m);
        sudokuSound.playSelect();
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        handleHint();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (!e.ctrlKey && !e.metaKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (!e.ctrlKey && !e.metaKey && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        setSelectedCell((prev) => {
          const cur = prev ?? { row: 4, col: 4 };
          if (e.key === 'ArrowUp') return { row: (cur.row + 8) % 9, col: cur.col };
          if (e.key === 'ArrowDown') return { row: (cur.row + 1) % 9, col: cur.col };
          if (e.key === 'ArrowLeft') return { row: cur.row, col: (cur.col + 8) % 9 };
          return { row: cur.row, col: (cur.col + 1) % 9 };
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    screen,
    isSectionActive,
    status,
    showGuide,
    showStats,
    showAchievements,
    showLeaderboard,
    showSettings,
    showDailyModal,
    handleTogglePause,
    handleInputDigit,
    handleEraseCell,
    handleHint,
    handleUndo,
    handleRedo,
  ]);

  const remainingTimeSec =
    timeLimitSec !== null ? Math.max(0, timeLimitSec - elapsedSec) : null;
  const activeThemeName =
    SUDOKU_THEMES.find((t) => t.id === settings.theme)?.name ?? 'Modern Dark';

  return (
    <div
      ref={containerRef}
      className="rounded-2xl border border-[#B6CBE3] dark:border-slate-800 bg-[#071423] text-slate-100 shadow-xl overflow-hidden"
    >
      {screen === 'HOME' ? (
        <div className="p-5 sm:p-8 space-y-6">
          {/* Top bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/90">
            <div className="flex items-center gap-3.5">
              <SudokuLogo className="w-12 h-12 shrink-0" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Trí tuệ · Logic · 9×9 Puzzle
                </div>
                <h2 className="text-xl sm:text-2xl font-black font-display tracking-tight text-white">
                  SUDOKU CLASSIC – BRAIN PUZZLE
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleUpdateSettings({
                    ...settings,
                    soundEnabled: !settings.soundEnabled,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-sky-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-500" />
                )}
                <span>{settings.soundEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}</span>
              </button>

              <button
                type="button"
                onClick={onExitToHub}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Quay lại Menu Thư giãn</span>
              </button>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => startNewGame(selectedDifficulty, selectedTimeMode, false)}
                  className="flex items-center justify-between p-4 rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 shadow-lg transition-colors cursor-pointer"
                >
                  <div className="text-left">
                    <div className="text-sm font-black">Chơi mới</div>
                    <div className="text-xs font-bold opacity-80">
                      {SUDOKU_DIFFICULTIES[selectedDifficulty].shortLabel} ·{' '}
                      {TIME_MODES.find((m) => m.id === selectedTimeMode)?.label}
                    </div>
                  </div>
                  <Play className="w-6 h-6 fill-current shrink-0" />
                </button>

                <button
                  type="button"
                  disabled={!savedSnapshot}
                  onClick={handleContinueSaved}
                  className={`flex items-center justify-between p-4 rounded-2xl border text-left transition-colors ${
                    savedSnapshot
                      ? 'border-emerald-400/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-white cursor-pointer'
                      : 'border-slate-800 bg-slate-900/50 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <div>
                    <div className="text-sm font-black">Tiếp tục</div>
                    <div className="text-xs opacity-85">
                      {savedSnapshot
                        ? `${SUDOKU_DIFFICULTIES[savedSnapshot.difficulty].shortLabel} · ${formatSudokuTime(
                            savedSnapshot.elapsedSec
                          )}`
                        : 'Chưa có ván đang lưu'}
                    </div>
                  </div>
                  <RotateCcw className="w-5 h-5 shrink-0" />
                </button>
              </div>

              {/* Difficulty + Time Mode Picker */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowDifficultySection((v) => !v)}
                    className="text-xs font-extrabold uppercase tracking-wide text-sky-300 cursor-pointer"
                  >
                    Chọn độ khó & Chế độ thời gian
                  </button>
                  <span className="text-[11px] text-slate-400">
                    Theme: <strong className="text-slate-200">{activeThemeName}</strong>
                  </span>
                </div>

                {showDifficultySection && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {DIFF_ORDER.map((diff) => {
                        const cfg = SUDOKU_DIFFICULTIES[diff];
                        const active = selectedDifficulty === diff;
                        return (
                          <button
                            key={diff}
                            type="button"
                            onClick={() => setSelectedDifficulty(diff)}
                            className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-sky-400 bg-sky-500/15'
                                : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-extrabold text-white">
                                {cfg.label}
                              </span>
                              <span className="text-[10px] font-mono text-amber-300">
                                x{cfg.scoreMultiplier.toFixed(1)}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                              {cfg.description}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-slate-800/80">
                      <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                        Chế độ thời gian:
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {TIME_MODES.map((tm) => (
                          <button
                            key={tm.id}
                            type="button"
                            onClick={() => setSelectedTimeMode(tm.id)}
                            className={`px-3 py-2 rounded-xl border text-left cursor-pointer ${
                              selectedTimeMode === tm.id
                                ? 'border-amber-400 bg-amber-400/15 text-white'
                                : 'border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="text-xs font-extrabold">{tm.label}</div>
                            <div className="text-[10px] text-slate-400">{tm.desc}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Right Column: Daily Challenge & Utility Menu */}
            <div className="lg:col-span-5 space-y-3">
              <button
                type="button"
                onClick={() => setShowDailyModal(true)}
                className="w-full p-4 rounded-2xl border border-amber-400/45 bg-gradient-to-br from-amber-500/20 via-amber-500/10 to-slate-900 hover:border-amber-300 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-amber-300 text-xs font-extrabold uppercase">
                    <Calendar className="w-4 h-4" />
                    <span>Thử thách hằng ngày</span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-amber-200">
                    {dailyTodayKey}
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-black text-white">
                  Daily Sudoku · +350 điểm thưởng
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  {dailyTodayRecord?.completed
                    ? `Đã hoàn thành hôm nay (${formatSudokuTime(
                        dailyTodayRecord.bestTimeSec ?? 0
                      )})`
                    : 'Một câu đố chuẩn hóa đồng nhất mỗi ngày. Nhấn để chọn cấp độ!'}
                </div>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowStats(true)}
                  className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/70 hover:bg-slate-800 text-left cursor-pointer"
                >
                  <BarChart3 className="w-5 h-5 text-sky-400 mb-1.5" />
                  <div className="text-xs font-extrabold text-white">Thống kê</div>
                  <div className="text-[11px] text-slate-400">
                    {stats.totalCompleted}/{stats.totalPlayed} ván thắng
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAchievements(true)}
                  className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/70 hover:bg-slate-800 text-left cursor-pointer"
                >
                  <Award className="w-5 h-5 text-amber-300 mb-1.5" />
                  <div className="text-xs font-extrabold text-white">Thành tựu</div>
                  <div className="text-[11px] text-slate-400">
                    {Object.keys(stats.achievements).length}/{SUDOKU_ACHIEVEMENTS.length} đã mở
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLeaderboard(true)}
                  className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/70 hover:bg-slate-800 text-left cursor-pointer"
                >
                  <Trophy className="w-5 h-5 text-emerald-400 mb-1.5" />
                  <div className="text-xs font-extrabold text-white">Bảng xếp hạng</div>
                  <div className="text-[11px] text-slate-400">
                    Kỷ lục: {stats.bestScore.toLocaleString('vi-VN')} đ
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setShowGuide(true)}
                  className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/70 hover:bg-slate-800 text-left cursor-pointer"
                >
                  <BookOpen className="w-5 h-5 text-cyan-300 mb-1.5" />
                  <div className="text-xs font-extrabold text-white">Hướng dẫn</div>
                  <div className="text-[11px] text-slate-400">Luật chơi & Phím tắt</div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="w-full p-3.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Settings className="w-4 h-4 text-sky-400" />
                  <span className="text-xs font-extrabold text-white">
                    Cài đặt & 6 Giao diện bàn cờ
                  </span>
                </div>
                <span className="text-[11px] font-bold text-sky-300">{activeThemeName}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* PLAYING SCREEN */
        <div className="p-3 sm:p-5 space-y-4">
          {/* Playing Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setScreen('HOME')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Menu Sudoku</span>
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-white">
                    {SUDOKU_DIFFICULTIES[difficulty].label}
                  </span>
                  {isDaily && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/40 text-[10px] font-extrabold text-amber-300">
                      Daily {dailyDateKey}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">
                  {settings.errorCheckingEnabled
                    ? settings.strictSolutionCheck
                      ? 'Kiểm lỗi: Đối chiếu đáp án'
                      : 'Kiểm lỗi: Theo luật Sudoku'
                    : 'Chế độ Normal (không báo lỗi)'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  handleUpdateSettings({
                    ...settings,
                    soundEnabled: !settings.soundEnabled,
                  })
                }
                title="Bật/tắt âm thanh"
                className="p-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-sky-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-500" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(true)}
                title="Hướng dẫn"
                className="p-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                title="Cài đặt & Theme"
                className="p-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
              {supportsFullscreen && (
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  title="Toàn màn hình"
                  className="p-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer"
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
                className="px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Menu Thư giãn
              </button>
            </div>
          </div>

          {/* HUD Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">
                {remainingTimeSec !== null ? 'Còn lại' : 'Thời gian'}
              </div>
              <div
                className={`font-mono text-base font-black tabular-nums flex items-center justify-center gap-1 ${
                  remainingTimeSec !== null && remainingTimeSec <= 60
                    ? 'text-rose-400'
                    : 'text-sky-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {formatSudokuTime(remainingTimeSec !== null ? remainingTimeSec : elapsedSec)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Ô trống</div>
              <div className="font-mono text-base font-black tabular-nums text-white">
                {81 - ruleValidation.filledCount}/81
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Lỗi ghi nhận</div>
              <div className="font-mono text-base font-black tabular-nums text-rose-300">
                {mistakes}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Gợi ý</div>
              <div className="font-mono text-base font-black tabular-nums text-amber-300">
                {maxHints !== null ? `${hintsUsed}/${maxHints}` : hintsUsed}
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Điểm dự kiến</div>
              <div className="font-mono text-base font-black tabular-nums text-emerald-300">
                {liveScore.toLocaleString('vi-VN')}
              </div>
            </div>
          </div>

          {/* Completion Banner (WON / TIME_UP) */}
          {(status === 'WON' || status === 'TIME_UP') && (
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                status === 'WON'
                  ? 'border-emerald-400/50 bg-emerald-500/15'
                  : 'border-rose-400/50 bg-rose-500/15'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {status === 'WON' ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-300 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-6 h-6 text-rose-300 shrink-0" />
                  )}
                  <div>
                    <h3 className="text-base font-black text-white">
                      {status === 'WON'
                        ? 'Chúc mừng! Bạn đã hoàn thành bảng Sudoku!'
                        : 'Hết giờ! Ván chơi đã kết thúc.'}
                    </h3>
                    <div className="text-xs text-slate-200">
                      Thời gian: <strong>{formatSudokuTime(elapsedSec)}</strong> · Lỗi:{' '}
                      <strong>{mistakes}</strong> · Gợi ý: <strong>{hintsUsed}</strong>
                      {completionSummary && status === 'WON' && (
                        <>
                          {' '}
                          · Điểm: <strong className="text-amber-300">{completionSummary.score.toLocaleString('vi-VN')} đ</strong>
                          {completionSummary.isNewBestScore && ' (Kỷ lục điểm mới!)'}
                          {completionSummary.isNewBestTime && ' (Kỷ lục tốc độ mới!)'}
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startNewGame(difficulty, timeMode, false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Ván mới</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLeaderboard(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-300" />
                    <span>Bảng xếp hạng</span>
                  </button>
                </div>
              </div>

              {newlyUnlocked.length > 0 && (
                <div className="pt-2 border-t border-emerald-400/30 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold text-amber-300">
                    Thành tựu mới mở khóa:
                  </span>
                  {newlyUnlocked.map((id) => {
                    const def = SUDOKU_ACHIEVEMENTS.find((a) => a.id === id);
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-xs font-bold text-amber-100"
                      >
                        <SudokuAchievementIcon id={id} unlocked />
                        <span>{def?.title ?? id}</span>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Full board mismatch warning (never false-win!) */}
          {status !== 'WON' &&
            status !== 'TIME_UP' &&
            ruleValidation.filledCount === 81 &&
            !strictValidation.matchesSolution && (
              <div className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-100">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  Bạn đã điền đủ 81 ô nhưng vẫn còn chữ số chưa trùng khớp lời giải chính xác hoặc bị trùng hàng/cột/vùng. Hãy kiểm tra lại các ô vừa điền!
                </span>
              </div>
            )}

          {/* Main Grid + Controls Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7">
              <SudokuBoard
                puzzle={puzzle}
                values={values}
                notes={notes}
                selectedCell={selectedCell}
                conflictKeys={displayedConflictKeys}
                showErrors={settings.errorCheckingEnabled}
                highlightSameDigits={settings.highlightSameDigits}
                digitSize={settings.digitSize}
                animationsEnabled={settings.animationsEnabled}
                themeId={settings.theme}
                status={status}
                activeHint={activeHint}
                onSelectCell={(row, col) => {
                  setSelectedCell({ row, col });
                  sudokuSound.playSelect();
                }}
                onResume={handleTogglePause}
                onRestart={() => startNewGame(difficulty, timeMode, isDaily)}
                onOpenSettings={() => setShowSettings(true)}
                onBackHome={() => setScreen('HOME')}
              />
            </div>

            <div className="lg:col-span-5 space-y-3.5">
              {/* Smart Hint Explanation Box */}
              {activeHint && (
                <div className="rounded-2xl border border-amber-400/45 bg-amber-500/10 p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                      <Lightbulb className="w-4 h-4" />
                      <span>{activeHint.techniqueLabel}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveHint(null)}
                      className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {activeHint.explanation}
                  </p>
                </div>
              )}

              {/* Primary Action Controls */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0 || status === 'PAUSED' || status === 'WON' || status === 'TIME_UP'}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  <Undo2 className="w-4 h-4 text-sky-300" />
                  <span>Hoàn tác</span>
                </button>

                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0 || status === 'PAUSED' || status === 'WON' || status === 'TIME_UP'}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  <Redo2 className="w-4 h-4 text-sky-300" />
                  <span>Làm lại</span>
                </button>

                <button
                  type="button"
                  onClick={handleEraseCell}
                  disabled={status === 'PAUSED' || status === 'WON' || status === 'TIME_UP'}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  <Eraser className="w-4 h-4 text-rose-300" />
                  <span>Xóa ô</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNotesMode((m) => !m);
                    sudokuSound.playSelect();
                  }}
                  aria-pressed={notesMode}
                  disabled={status === 'PAUSED' || status === 'WON' || status === 'TIME_UP'}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40 ${
                    notesMode
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/50'
                      : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <Pencil className="w-4 h-4" />
                  <span>Ghi chú: {notesMode ? 'Bật' : 'Tắt'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleHint}
                  disabled={status === 'PAUSED' || status === 'WON' || status === 'TIME_UP'}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  <Lightbulb className="w-4 h-4 text-amber-300" />
                  <span>Gợi ý</span>
                </button>

                <button
                  type="button"
                  onClick={handleTogglePause}
                  disabled={status === 'WON' || status === 'TIME_UP'}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  {status === 'PAUSED' ? (
                    <>
                      <Play className="w-4 h-4 text-emerald-300 fill-current" />
                      <span>Tiếp tục</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4 text-amber-300" />
                      <span>Tạm dừng</span>
                    </>
                  )}
                </button>
              </div>

              {/* 1-9 Digit Keypad */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                  <span>
                    {notesMode
                      ? 'Chế độ Ghi chú: chọn số để đánh dấu ứng viên'
                      : 'Bảng số cảm ứng (chạm để điền nhanh)'}
                  </span>
                </div>
                <div className="grid grid-cols-9 sm:grid-cols-3 gap-1.5 sm:gap-2">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                    const remaining = Math.max(0, 9 - digitCounts[num]);
                    const isDone = remaining === 0;
                    return (
                      <button
                        key={num}
                        type="button"
                        disabled={status === 'PAUSED' || status === 'WON' || status === 'TIME_UP'}
                        onClick={() => handleInputDigit(num)}
                        className={`py-2.5 sm:py-3 rounded-xl border flex flex-col items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                          isDone
                            ? 'border-slate-800 bg-slate-950/60 text-slate-500'
                            : notesMode
                            ? 'border-sky-400/40 bg-sky-500/10 hover:bg-sky-500/25 text-sky-200'
                            : 'border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-white'
                        }`}
                      >
                        <span className="font-mono text-lg sm:text-xl font-black leading-none">
                          {num}
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-mono text-slate-400 mt-1">
                          còn {remaining}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Notes Utilities & New Board */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleAutoFillNotes}
                  disabled={status === 'PAUSED' || status === 'WON' || status === 'TIME_UP'}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-slate-200 cursor-pointer disabled:opacity-40"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Tự điền ghi chú</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearCellNotes}
                  disabled={status === 'PAUSED' || status === 'WON' || status === 'TIME_UP'}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-slate-200 cursor-pointer disabled:opacity-40"
                >
                  <Eraser className="w-3.5 h-3.5 text-amber-300" />
                  <span>Xóa ghi chú ô</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearAllNotes}
                  disabled={status === 'PAUSED' || status === 'WON' || status === 'TIME_UP'}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-slate-200 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                  <span>Xóa hết ghi chú</span>
                </button>
                <button
                  type="button"
                  onClick={() => startNewGame(difficulty, timeMode, false)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 text-[11px] font-extrabold text-sky-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Tạo ván mới</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {showGuide && <SudokuGuideModal onClose={() => setShowGuide(false)} />}
      {showStats && <SudokuStatsModal stats={stats} onClose={() => setShowStats(false)} />}
      {showAchievements && (
        <SudokuAchievementsModal stats={stats} onClose={() => setShowAchievements(false)} />
      )}
      {showLeaderboard && (
        <SudokuLeaderboardModal stats={stats} onClose={() => setShowLeaderboard(false)} />
      )}
      {showSettings && (
        <SudokuSettingsModal
          settings={settings}
          onUpdate={handleUpdateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
      {showDailyModal && (
        <SudokuDailyModal
          stats={stats}
          initialDifficulty={selectedDifficulty}
          onStartDaily={(diff) => startNewGame(diff, 'unlimited', true)}
          onClose={() => setShowDailyModal(false)}
        />
      )}
    </div>
  );
};
