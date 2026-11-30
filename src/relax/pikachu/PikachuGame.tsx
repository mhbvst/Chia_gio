import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Flame,
  Gamepad2,
  Info,
  Layers,
  Settings,
  Shield,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  addPikachuMatchedPairsStat,
  AllDifficultyTracksProgress,
  clearPikachuProgress,
  DifficultyTrackId,
  loadAllDifficultyTracksProgress,
  loadGlobalRelaxSettings,
  loadPikachuCampaignProgress,
  loadPikachuProgress,
  loadPikachuRecords,
  loadPikachuSettings,
  PikachuCampaignProgress,
  PikachuDifficulty,
  PikachuPlayContext,
  PikachuRecords,
  recordPikachuRoundStart,
  recordPikachuWin,
  recordSurvivalProgress,
  saveCampaignLevelResult,
  saveDifficultyTrackCurrentLevel,
  saveDifficultyTrackLevelResult,
  saveGlobalRelaxSettings,
  savePikachuProgress,
  savePikachuSettings,
} from '../GameStorage';
import { soundManager } from '../GameSound';
import {
  getSpriteMap,
  preloadHiDpiSpritesForIds,
  shouldUseHiDpiSprites,
} from './GameAssets';
import {
  applyTileMovement,
  BoardMatrix,
  BoardShape,
  buildBoardMask,
  calculateMatchScore,
  calculateWinBonus,
  countRemainingTiles,
  findConnectPath,
  findValidHintPair,
  formatDurationMMSS,
  generatePikachuBoard,
  getGravityForLevel,
  getNextCycleStep,
  GridPoint,
  MovementMechanic,
  PIKACHU_DIFFICULTIES,
  TileMovementDelta,
} from './GameEngine';
import {
  generateSmartBoard,
  shuffleRemainingTilesSafe,
  validateBoardState,
} from './BoardPipeline';
import { GameControls } from './GameControls';
import { GameHeader } from './GameHeader';
import { GameResultModal } from './GameResultModal';
import { GameSettingsModal } from './GameSettingsModal';
import {
  CAMPAIGN_LEVELS,
  evaluateCampaignStars,
  getCampaignLevelById,
  getChapterForLevel,
  getSurvivalStageConfig,
} from './LevelCatalog';
import {
  DIFFICULTY_TRACK_LEVELS,
  DIFFICULTY_TRACK_META,
  getDifficultyTrackLevelById,
} from './DifficultyTrackCatalog';
import { LeaderboardModal } from './LeaderboardModal';
import { HubTab, LevelSelectView } from './LevelSelectView';
import { BoardMovementCue, FloatingScoreItem, PikachuBoard } from './PikachuBoard';
import { PikachuModeHub } from './PikachuModeHub';

type RoundStatus = 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';
type PikachuScreenView = 'HUB' | 'LEVEL_SELECT' | 'PLAYING';

interface PikachuGameProps {
  globalSoundEnabled: boolean;
  isSectionActive?: boolean;
  onSyncGlobalSound: (enabled: boolean) => void;
  onPauseStateChange?: (paused: boolean) => void;
  onExitToHub: () => void;
}

function getDefaultPortraitPreference(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 640;
}

export const PikachuGame: React.FC<PikachuGameProps> = ({
  globalSoundEnabled,
  isSectionActive = true,
  onSyncGlobalSound,
  onPauseStateChange,
  onExitToHub,
}) => {
  const initialSettings = useMemo(() => loadPikachuSettings(), []);
  const initialGlobal = useMemo(() => loadGlobalRelaxSettings(), []);

  const [difficulty, setDifficulty] = useState<PikachuDifficulty>(initialSettings.difficulty);
  const [basicMode, setBasicMode] = useState<boolean>(initialSettings.basicMode);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(globalSoundEnabled);
  const [portraitBoard, setPortraitBoard] = useState<boolean>(getDefaultPortraitPreference);
  const [playerName, setPlayerName] = useState<string>(initialGlobal.playerName);
  const [records, setRecords] = useState<PikachuRecords>(() => loadPikachuRecords());
  const [tracksProgress, setTracksProgress] = useState<AllDifficultyTracksProgress>(() =>
    loadAllDifficultyTracksProgress()
  );
  const [campaignProgress, setCampaignProgress] = useState<PikachuCampaignProgress>(() =>
    loadPikachuCampaignProgress()
  );

  // Mode & screen view state
  const initialTrackDiff: DifficultyTrackId =
    initialSettings.difficulty === 'easy'
      ? 'easy'
      : initialSettings.difficulty === 'hard' || initialSettings.difficulty === 'challenge'
      ? 'hard'
      : 'normal';
  const [playContext, setPlayContext] = useState<PikachuPlayContext>('track');
  const [trackDifficulty, setTrackDifficulty] = useState<DifficultyTrackId>(initialTrackDiff);
  const [trackLevelId, setTrackLevelId] = useState<number>(() => {
    const tp = loadAllDifficultyTracksProgress()[initialTrackDiff];
    return Math.min(30, tp.currentLevelId || tp.highestUnlockedLevel);
  });
  const [campaignLevelId, setCampaignLevelId] = useState<number>(() =>
    Math.min(100, loadPikachuCampaignProgress().highestUnlockedLevel)
  );
  const [survivalStreak, setSurvivalStreak] = useState<number>(1);
  const [screenView, setScreenView] = useState<PikachuScreenView>('HUB');
  const [levelSelectRequestedTab, setLevelSelectRequestedTab] = useState<HubTab>('easy');

  // Active round state
  const [level, setLevel] = useState<number>(1);
  const [board, setBoard] = useState<BoardMatrix>(() => []);
  const [boardMask, setBoardMask] = useState<boolean[][] | undefined>(undefined);
  const [score, setScore] = useState<number>(0);
  const [moves, setMoves] = useState<number>(0);
  const [movesLeft, setMovesLeft] = useState<number | null>(null);
  const [moveLimit, setMoveLimit] = useState<number | null>(null);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [hintsLeft, setHintsLeft] = useState<number>(5);
  const [shufflesUsed, setShufflesUsed] = useState<number>(0);
  const [shufflesLeft, setShufflesLeft] = useState<number>(10);
  const [combo, setCombo] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [totalTimeSec, setTotalTimeSec] = useState<number | null>(null);
  const [initialPairs, setInitialPairs] = useState<number>(0);
  const [matchedPairs, setMatchedPairs] = useState<number>(0);
  const [status, setStatus] = useState<RoundStatus>('PLAYING');
  const [failReason, setFailReason] = useState<string | undefined>(undefined);

  // Interaction visual state
  const [selected, setSelected] = useState<GridPoint | null>(null);
  const [hintPair, setHintPair] = useState<{ a: GridPoint; b: GridPoint } | null>(null);
  const [hintPath, setHintPath] = useState<GridPoint[] | null>(null);
  const [activePath, setActivePath] = useState<GridPoint[] | null>(null);
  const [matchedFlashKeys, setMatchedFlashKeys] = useState<Set<string>>(() => new Set());
  const [mismatchKeys, setMismatchKeys] = useState<Set<string>>(() => new Set());
  const [floatingScores, setFloatingScores] = useState<FloatingScoreItem[]>([]);
  const [shuffleAnimKey, setShuffleAnimKey] = useState<number>(0);
  const [movementCue, setMovementCue] = useState<BoardMovementCue | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  // Modals & result breakdown
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean>(false);
  const [restartConfirmOpen, setRestartConfirmOpen] = useState<boolean>(false);
  const [winSummary, setWinSummary] = useState<{
    bonusPoints: number;
    starsEarned: 0 | 1 | 2 | 3;
    isNewBestScore: boolean;
    isNewBestTime: boolean;
  }>({
    bonusPoints: 0,
    starsEarned: 0,
    isNewBestScore: false,
    isNewBestTime: false,
  });

  // Fullscreen
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const supportsFullscreen =
    typeof document !== 'undefined' && Boolean(document.documentElement.requestFullscreen);

  // Timing & timeout cleanup refs
  const lastMatchAtRef = useRef<number>(0);
  const noticeTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const pathTimerRef = useRef<number | null>(null);
  const moveUnlockTimerRef = useRef<number | null>(null);
  const mismatchTimerRef = useRef<number | null>(null);
  const floatTimersRef = useRef<number[]>([]);
  const floatIdRef = useRef<number>(1);
  const moveCueIdRef = useRef<number>(1);
  const resolvingRef = useRef<boolean>(false);

  const [hdSpriteRevision, setHdSpriteRevision] = useState<number>(0);
  const preferHiDpi = useMemo(() => shouldUseHiDpiSprites(), []);

  const spriteMap = useMemo(() => {
    void hdSpriteRevision;
    return getSpriteMap(initialSettings.spritePackId, preferHiDpi);
  }, [initialSettings.spritePackId, preferHiDpi, hdSpriteRevision]);

  useEffect(() => {
    if (!preferHiDpi || board.length === 0) return;
    const activeIds = new Set<string>();
    for (const row of board) {
      for (const cell of row) {
        if (cell) activeIds.add(cell);
      }
    }
    if (activeIds.size === 0) return;
    preloadHiDpiSpritesForIds(Array.from(activeIds), () => {
      setHdSpriteRevision((v) => v + 1);
    });
  }, [board, preferHiDpi]);

  const currentTrackConfig = useMemo(
    () => getDifficultyTrackLevelById(trackDifficulty, trackLevelId),
    [trackDifficulty, trackLevelId]
  );

  const currentCampaignConfig = useMemo(
    () => getCampaignLevelById(campaignLevelId),
    [campaignLevelId]
  );

  const currentChapter = useMemo(
    () => getChapterForLevel(campaignLevelId),
    [campaignLevelId]
  );

  const currentSurvivalConfig = useMemo(
    () => getSurvivalStageConfig(survivalStreak),
    [survivalStreak]
  );

  // Sync sound without auto-playing audio
  useEffect(() => {
    setSoundEnabled(globalSoundEnabled);
    soundManager.setEnabled(globalSoundEnabled);
  }, [globalSoundEnabled]);

  useEffect(() => {
    onPauseStateChange?.(screenView === 'PLAYING' && status === 'PAUSED');
  }, [screenView, status, onPauseStateChange]);

  const showNotice = useCallback((text: string) => {
    setNoticeBanner(text);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeBanner(null);
    }, 3400);
  }, []);

  const clearTransientTimers = useCallback(() => {
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    if (pathTimerRef.current !== null) window.clearTimeout(pathTimerRef.current);
    if (moveUnlockTimerRef.current !== null) window.clearTimeout(moveUnlockTimerRef.current);
    if (mismatchTimerRef.current !== null) window.clearTimeout(mismatchTimerRef.current);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    for (const id of floatTimersRef.current) {
      window.clearTimeout(id);
    }
    floatTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTransientTimers();
  }, [clearTransientTimers]);

  // Launch a Difficulty Track Level (Easy / Normal / Hard · 30 levels each)
  const startTrackLevel = useCallback(
    (targetTrackId: DifficultyTrackId, targetLevelId: number) => {
      clearTransientTimers();
      resolvingRef.current = false;
      const cfg = getDifficultyTrackLevelById(targetTrackId, targetLevelId);
      const mask = buildBoardMask(cfg.boardType, cfg.rows, cfg.cols, cfg.customPattern);
      const generated = generateSmartBoard({
        mask,
        distinctSprites: cfg.distinctSprites,
        spritePackId: initialSettings.spritePackId,
        targetDifficulty: targetTrackId,
        movement: cfg.movement,
        movementSequence: cfg.movementSequence,
        rotateEveryPairs: cfg.rotateEveryPairs,
      });

      setTracksProgress(saveDifficultyTrackCurrentLevel(targetTrackId, cfg.levelId));
      setPlayContext('track');
      setTrackDifficulty(targetTrackId);
      setTrackLevelId(cfg.levelId);
      setDifficulty(targetTrackId);
      setScreenView('PLAYING');
      setLevel(cfg.levelId);
      setBoard(generated);
      setBoardMask(mask);
      setScore(0);
      setMoves(0);
      setMovesLeft(cfg.moveLimit);
      setMoveLimit(cfg.moveLimit);
      setHintsUsed(0);
      setHintsLeft(cfg.initialHints);
      setShufflesUsed(0);
      setShufflesLeft(cfg.initialShuffles);
      setCombo(0);
      setElapsedSec(0);
      setRemainingSec(cfg.timeLimit);
      setTotalTimeSec(cfg.timeLimit);
      setInitialPairs(cfg.pairCount);
      setMatchedPairs(0);
      setStatus('PLAYING');
      setFailReason(undefined);
      setSelected(null);
      setHintPair(null);
      setHintPath(null);
      setActivePath(null);
      setMatchedFlashKeys(new Set());
      setMismatchKeys(new Set());
      setFloatingScores([]);
      setMovementCue(null);
      setWinSummary({
        bonusPoints: 0,
        starsEarned: 0,
        isNewBestScore: false,
        isNewBestTime: false,
      });
      lastMatchAtRef.current = 0;

      if (cfg.tipText) {
        showNotice(cfg.tipText);
      } else {
        setNoticeBanner(null);
      }

      clearPikachuProgress();
      setRecords(recordPikachuRoundStart());
    },
    [clearTransientTimers, initialSettings.spritePackId, showNotice]
  );

  // Launch a Campaign Level
  const startCampaignLevel = useCallback(
    (targetLevelId: number) => {
      clearTransientTimers();
      resolvingRef.current = false;
      const cfg = getCampaignLevelById(targetLevelId);
      const mask = buildBoardMask(cfg.boardType, cfg.rows, cfg.cols, cfg.customPattern);
      const targetProfile =
        cfg.difficulty === 'beginner' || cfg.difficulty === 'easy'
          ? 'easy'
          : cfg.difficulty === 'normal'
          ? 'normal'
          : 'hard';
      const generated = generateSmartBoard({
        mask,
        distinctSprites: cfg.distinctSprites,
        spritePackId: initialSettings.spritePackId,
        targetDifficulty: targetProfile,
        movement: cfg.movement,
        movementSequence: cfg.movementSequence,
        rotateEveryPairs: cfg.rotateEveryPairs,
      });

      setPlayContext('campaign');
      setCampaignLevelId(cfg.levelId);
      setScreenView('PLAYING');
      setLevel(cfg.levelId);
      setBoard(generated);
      setBoardMask(mask);
      setScore(0);
      setMoves(0);
      setMovesLeft(cfg.moveLimit);
      setMoveLimit(cfg.moveLimit);
      setHintsUsed(0);
      setHintsLeft(cfg.initialHints);
      setShufflesUsed(0);
      setShufflesLeft(cfg.initialShuffles);
      setCombo(0);
      setElapsedSec(0);
      setRemainingSec(cfg.timeLimit);
      setTotalTimeSec(cfg.timeLimit);
      setInitialPairs(cfg.pairCount);
      setMatchedPairs(0);
      setStatus('PLAYING');
      setFailReason(undefined);
      setSelected(null);
      setHintPair(null);
      setHintPath(null);
      setActivePath(null);
      setMatchedFlashKeys(new Set());
      setMismatchKeys(new Set());
      setFloatingScores([]);
      setMovementCue(null);
      setWinSummary({
        bonusPoints: 0,
        starsEarned: 0,
        isNewBestScore: false,
        isNewBestTime: false,
      });
      lastMatchAtRef.current = 0;

      if (cfg.tipText) {
        showNotice(cfg.tipText);
      } else {
        setNoticeBanner(null);
      }

      clearPikachuProgress();
      setRecords(recordPikachuRoundStart());
    },
    [clearTransientTimers, initialSettings.spritePackId, showNotice]
  );

  // Launch Survival Stage
  const startSurvivalStage = useCallback(
    (opts: { stage: number; carryScore?: number; carryRemainingSec?: number }) => {
      clearTransientTimers();
      resolvingRef.current = false;
      const cfg = getSurvivalStageConfig(opts.stage);
      const mask = buildBoardMask(cfg.boardType, cfg.rows, cfg.cols);
      const generated = generateSmartBoard({
        mask,
        distinctSprites: cfg.distinctSprites,
        spritePackId: initialSettings.spritePackId,
        targetDifficulty: cfg.stage <= 2 ? 'normal' : 'hard',
        movement: cfg.movement,
        movementSequence: cfg.movementSequence,
      });
      const pairs = countRemainingTiles(generated) / 2;
      const startTime =
        opts.carryRemainingSec !== undefined
          ? Math.min(cfg.initialTimeSec, opts.carryRemainingSec + cfg.carryBonusSec)
          : cfg.initialTimeSec;

      setPlayContext('survival');
      setSurvivalStreak(cfg.stage);
      setScreenView('PLAYING');
      setLevel(cfg.stage);
      setBoard(generated);
      setBoardMask(mask);
      setScore(opts.carryScore ?? 0);
      setMoves(0);
      setMovesLeft(null);
      setMoveLimit(null);
      setHintsUsed(0);
      setHintsLeft(cfg.initialHints);
      setShufflesUsed(0);
      setShufflesLeft(cfg.initialShuffles);
      setCombo(0);
      setElapsedSec(0);
      setRemainingSec(startTime);
      setTotalTimeSec(cfg.initialTimeSec);
      setInitialPairs(pairs);
      setMatchedPairs(0);
      setStatus('PLAYING');
      setFailReason(undefined);
      setSelected(null);
      setHintPair(null);
      setHintPath(null);
      setActivePath(null);
      setMatchedFlashKeys(new Set());
      setMismatchKeys(new Set());
      setFloatingScores([]);
      setMovementCue(null);
      setWinSummary({
        bonusPoints: 0,
        starsEarned: 0,
        isNewBestScore: false,
        isNewBestTime: false,
      });
      lastMatchAtRef.current = 0;

      if (opts.stage > 1) {
        showNotice(`Vòng Sinh tồn ${cfg.stage}: +${cfg.carryBonusSec} giây thưởng!`);
      } else {
        showNotice('Chế độ Sinh tồn: hoàn thành liên tiếp các bàn để giữ chuỗi kỷ lục!');
      }

      clearPikachuProgress();
      setRecords(recordPikachuRoundStart());
    },
    [clearTransientTimers, initialSettings.spritePackId, showNotice]
  );

  // Launch Classic Free Play Round (preserves original Classic mode 100%)
  const startClassicRound = useCallback(
    (opts: {
      nextDiff: PikachuDifficulty;
      nextBasic: boolean;
      nextPortrait: boolean;
      nextLevel: number;
      carryScore?: number;
    }) => {
      clearTransientTimers();
      resolvingRef.current = false;
      const cfg = PIKACHU_DIFFICULTIES[opts.nextDiff];
      const rows = opts.nextPortrait ? cfg.mobileRows : cfg.desktopRows;
      const cols = opts.nextPortrait ? cfg.mobileCols : cfg.desktopCols;
      const generated = generatePikachuBoard({
        rows,
        cols,
        distinctSprites: cfg.distinctSprites,
        spritePackId: initialSettings.spritePackId,
      });
      const pairs = (rows * cols) / 2;
      const timeLimit = opts.nextBasic ? null : cfg.timeLimitSec;
      const hints = opts.nextBasic ? 8 : cfg.initialHints;
      const shuffles = opts.nextBasic ? 12 : cfg.initialShuffles;

      setPlayContext('classic');
      setScreenView('PLAYING');
      setDifficulty(opts.nextDiff);
      setBasicMode(opts.nextBasic);
      setPortraitBoard(opts.nextPortrait);
      setLevel(opts.nextLevel);
      setBoard(generated);
      setBoardMask(undefined);
      setScore(opts.carryScore ?? 0);
      setMoves(0);
      setMovesLeft(null);
      setMoveLimit(null);
      setHintsUsed(0);
      setHintsLeft(hints);
      setShufflesUsed(0);
      setShufflesLeft(shuffles);
      setCombo(0);
      setElapsedSec(0);
      setRemainingSec(timeLimit);
      setTotalTimeSec(timeLimit);
      setInitialPairs(pairs);
      setMatchedPairs(0);
      setStatus('PLAYING');
      setFailReason(undefined);
      setSelected(null);
      setHintPair(null);
      setHintPath(null);
      setActivePath(null);
      setMatchedFlashKeys(new Set());
      setMismatchKeys(new Set());
      setFloatingScores([]);
      setMovementCue(null);
      setNoticeBanner(null);
      setWinSummary({
        bonusPoints: 0,
        starsEarned: 0,
        isNewBestScore: false,
        isNewBestTime: false,
      });
      lastMatchAtRef.current = 0;

      clearPikachuProgress();
      setRecords(recordPikachuRoundStart());
    },
    [clearTransientTimers, initialSettings.spritePackId]
  );

  // Initialize: restore ONLY an explicitly paused board, otherwise start on Mode Hub
  useEffect(() => {
    const saved = loadPikachuProgress();
    const hasOnlyValidSprites =
      saved &&
      saved.board.length > 0 &&
      saved.board.every((row) => row.every((cell) => cell === null || Boolean(spriteMap[cell])));

    if (
      saved &&
      Boolean(saved.paused) &&
      hasOnlyValidSprites &&
      countRemainingTiles(saved.board) >= 2
    ) {
      const ctx: PikachuPlayContext = saved.playContext ?? 'classic';
      const cfg = PIKACHU_DIFFICULTIES[saved.difficulty] || PIKACHU_DIFFICULTIES.normal;

      setPlayContext(ctx);
      if (ctx === 'track' && saved.trackDifficulty && saved.trackLevelId) {
        const lvlCfg = getDifficultyTrackLevelById(saved.trackDifficulty, saved.trackLevelId);
        setTrackDifficulty(saved.trackDifficulty);
        setTrackLevelId(lvlCfg.levelId);
        setHintsLeft(Math.max(1, lvlCfg.initialHints - saved.hintsUsed));
        setShufflesLeft(Math.max(1, lvlCfg.initialShuffles - saved.shufflesUsed));
        setMoveLimit(lvlCfg.moveLimit);
        setMovesLeft(saved.movesLeft ?? lvlCfg.moveLimit);
        setTotalTimeSec(saved.totalTimeSec ?? lvlCfg.timeLimit);
        setRemainingSec(lvlCfg.timeLimit !== null ? saved.remainingSec : null);
      } else if (ctx === 'campaign' && saved.campaignLevelId) {
        const lvlCfg = getCampaignLevelById(saved.campaignLevelId);
        setCampaignLevelId(lvlCfg.levelId);
        setHintsLeft(Math.max(1, lvlCfg.initialHints - saved.hintsUsed));
        setShufflesLeft(Math.max(1, lvlCfg.initialShuffles - saved.shufflesUsed));
        setMoveLimit(lvlCfg.moveLimit);
        setMovesLeft(saved.movesLeft ?? lvlCfg.moveLimit);
        setTotalTimeSec(saved.totalTimeSec ?? lvlCfg.timeLimit);
        setRemainingSec(lvlCfg.timeLimit !== null ? saved.remainingSec : null);
      } else if (ctx === 'survival') {
        const stage = saved.survivalStreak ?? saved.level ?? 1;
        const survCfg = getSurvivalStageConfig(stage);
        setSurvivalStreak(stage);
        setHintsLeft(Math.max(1, survCfg.initialHints - saved.hintsUsed));
        setShufflesLeft(Math.max(1, survCfg.initialShuffles - saved.shufflesUsed));
        setMoveLimit(null);
        setMovesLeft(null);
        setTotalTimeSec(saved.totalTimeSec ?? survCfg.initialTimeSec);
        setRemainingSec(saved.remainingSec);
      } else {
        setHintsLeft(Math.max(1, (saved.basicMode ? 8 : cfg.initialHints) - saved.hintsUsed));
        setShufflesLeft(Math.max(1, (saved.basicMode ? 12 : cfg.initialShuffles) - saved.shufflesUsed));
        setMoveLimit(null);
        setMovesLeft(null);
        setTotalTimeSec(saved.basicMode ? null : cfg.timeLimitSec);
        setRemainingSec(saved.basicMode ? null : saved.remainingSec);
      }

      setDifficulty(saved.difficulty);
      setBasicMode(saved.basicMode);
      setPortraitBoard(saved.rows > saved.cols);
      setLevel(saved.level);
      setBoard(saved.board);
      setBoardMask(saved.mask);
      setScore(saved.score);
      setMoves(saved.moves);
      setHintsUsed(saved.hintsUsed);
      setShufflesUsed(saved.shufflesUsed);
      setCombo(saved.combo);
      setElapsedSec(saved.elapsedSec);
      setInitialPairs(saved.initialPairs);
      setMatchedPairs(saved.matchedPairs);
      setScreenView('PLAYING');
      setStatus('PAUSED');
      return;
    }

    if (saved) {
      clearPikachuProgress();
    }
    setScreenView('HUB');
    // Only initialize on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist in-progress board state whenever core round state updates
  useEffect(() => {
    if (screenView !== 'PLAYING' || board.length === 0) return;
    if (status === 'VICTORY' || status === 'GAME_OVER') {
      clearPikachuProgress();
      return;
    }
    if (matchedPairs > 0 || moves > 0 || elapsedSec > 3 || status === 'PAUSED') {
      savePikachuProgress({
        playContext,
        trackDifficulty: playContext === 'track' ? trackDifficulty : undefined,
        trackLevelId: playContext === 'track' ? trackLevelId : undefined,
        campaignLevelId: playContext === 'campaign' ? campaignLevelId : undefined,
        survivalStreak: playContext === 'survival' ? survivalStreak : undefined,
        difficulty,
        basicMode,
        level,
        rows: board.length,
        cols: board[0]?.length ?? 0,
        board,
        mask: boardMask,
        score,
        moves,
        movesLeft,
        hintsUsed,
        shufflesUsed,
        combo,
        elapsedSec,
        remainingSec,
        totalTimeSec,
        initialPairs,
        matchedPairs,
        paused: status === 'PAUSED',
        savedAt: new Date().toISOString(),
      });
    }
  }, [
    screenView,
    playContext,
    trackDifficulty,
    trackLevelId,
    campaignLevelId,
    survivalStreak,
    board,
    boardMask,
    status,
    difficulty,
    basicMode,
    level,
    score,
    moves,
    movesLeft,
    hintsUsed,
    shufflesUsed,
    combo,
    elapsedSec,
    remainingSec,
    totalTimeSec,
    initialPairs,
    matchedPairs,
  ]);

  // 1-second timer while playing (pauses cleanly on hub, level select, pause, modals, or inactive section)
  useEffect(() => {
    if (
      !isSectionActive ||
      screenView !== 'PLAYING' ||
      status !== 'PLAYING' ||
      settingsOpen ||
      leaderboardOpen ||
      restartConfirmOpen
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      setRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          setFailReason('Thời gian quy định đã kết thúc.');
          setStatus('GAME_OVER');
          soundManager.playGameOver();
          clearPikachuProgress();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isSectionActive, screenView, status, settingsOpen, leaderboardOpen, restartConfirmOpen]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Escape key pauses/resumes active play only when Relax section is visible
  useEffect(() => {
    if (!isSectionActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (screenView !== 'PLAYING' || settingsOpen || leaderboardOpen || restartConfirmOpen) return;
      if (status === 'PLAYING') {
        setStatus('PAUSED');
      } else if (status === 'PAUSED') {
        setStatus('PLAYING');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSectionActive, screenView, status, settingsOpen, leaderboardOpen, restartConfirmOpen]);

  const classicGravityMode = useMemo(
    () => getGravityForLevel(level, difficulty, basicMode),
    [level, difficulty, basicMode]
  );

  const activeStagedLevelConfig =
    playContext === 'track'
      ? currentTrackConfig
      : playContext === 'campaign'
      ? currentCampaignConfig
      : null;

  const activeBoardShape: BoardShape | undefined = activeStagedLevelConfig
    ? activeStagedLevelConfig.boardType
    : playContext === 'survival'
    ? currentSurvivalConfig.boardType
    : undefined;

  const activeMovement: MovementMechanic = activeStagedLevelConfig
    ? activeStagedLevelConfig.movement
    : playContext === 'survival'
    ? currentSurvivalConfig.movement
    : 'static';

  const activeMovementSequence: MovementMechanic[] | undefined = activeStagedLevelConfig
    ? activeStagedLevelConfig.movementSequence
    : playContext === 'survival'
    ? currentSurvivalConfig.movementSequence
    : undefined;

  const nextCycleStep = useMemo(
    () => getNextCycleStep(activeMovement, activeMovementSequence, matchedPairs),
    [activeMovement, activeMovementSequence, matchedPairs]
  );

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundManager.setEnabled(next);
    onSyncGlobalSound(next);
    savePikachuSettings({
      difficulty,
      basicMode,
      soundEnabled: next,
      spritePackId: initialSettings.spritePackId,
    });
    const global = loadGlobalRelaxSettings();
    saveGlobalRelaxSettings({ ...global, soundEnabled: next });
    if (next) soundManager.playSelect();
  };

  const handleShuffle = useCallback(
    (freeAutoShuffle = false) => {
      if (status !== 'PLAYING') return;
      if (!freeAutoShuffle && shufflesLeft <= 0) {
        showNotice('Bạn đã hết lượt đổi vị trí trong bàn này.');
        return;
      }
      setBoard((prev) =>
        shuffleRemainingTilesSafe({
          board: prev,
          mask: boardMask,
          movement: activeMovement,
          movementSequence: activeMovementSequence,
          rotateEveryPairs: activeStagedLevelConfig?.rotateEveryPairs,
        })
      );
      setSelected(null);
      setHintPair(null);
      setHintPath(null);
      if (!basicMode) {
        setShuffleAnimKey((k) => k + 1);
      }
      if (!freeAutoShuffle) {
        setShufflesLeft((c) => Math.max(0, c - 1));
        setShufflesUsed((c) => c + 1);
        showNotice('Đã xáo trộn lại vị trí các ô còn lại.');
      } else {
        showNotice('Không còn nước đi hợp lệ — hệ thống đã tự động xáo trộn.');
      }
      soundManager.playShuffle();
    },
    [
      status,
      shufflesLeft,
      showNotice,
      basicMode,
      boardMask,
      activeMovement,
      activeMovementSequence,
      activeStagedLevelConfig,
    ]
  );

  const handleHint = () => {
    if (status !== 'PLAYING') return;
    if (hintsLeft <= 0) {
      showNotice('Bạn đã dùng hết lượt gợi ý ở bàn này.');
      return;
    }
    const found = findValidHintPair(board);
    if (!found) {
      showNotice('Hiện không còn cặp nối hợp lệ — hãy nhấn Đổi vị trí.');
      return;
    }
    setHintPair({ a: found.a, b: found.b });
    setHintPath(found.path);
    setHintsLeft((c) => Math.max(0, c - 1));
    setHintsUsed((c) => c + 1);

    if (
      activeStagedLevelConfig &&
      activeStagedLevelConfig.hintTimePenaltySec &&
      remainingSec !== null
    ) {
      const penalty = activeStagedLevelConfig.hintTimePenaltySec;
      setRemainingSec((prev) => (prev !== null ? Math.max(1, prev - penalty) : null));
      showNotice(`Đã bật gợi ý (-${penalty} giây).`);
    }

    soundManager.playHint();
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintPair(null);
      setHintPath(null);
    }, 2600);
  };

  const handleToggleBasicMode = () => {
    const nextBasic = !basicMode;
    setBasicMode(nextBasic);
    savePikachuSettings({
      difficulty,
      basicMode: nextBasic,
      soundEnabled,
      spritePackId: initialSettings.spritePackId,
    });
    if (playContext !== 'classic') {
      showNotice(
        nextBasic
          ? 'Đã bật giảm hiệu ứng chuyển động.'
          : 'Đã bật đầy đủ hiệu ứng hình ảnh.'
      );
      return;
    }
    if (nextBasic) {
      setRemainingSec(null);
      setTotalTimeSec(null);
      showNotice('Đã bật Chế độ Cơ bản: tắt đồng hồ đếm ngược và hiệu ứng phụ.');
    } else {
      const cfg = PIKACHU_DIFFICULTIES[difficulty];
      const restored = cfg.timeLimitSec
        ? Math.max(60, cfg.timeLimitSec - elapsedSec)
        : null;
      setRemainingSec(restored);
      setTotalTimeSec(cfg.timeLimitSec);
      showNotice('Đã tắt Chế độ Cơ bản: bật lại đồng hồ thử thách.');
    }
  };

  const handleTileSelect = (pt: GridPoint) => {
    if (status !== 'PLAYING' || resolvingRef.current) return;
    const cellVal = board[pt.r]?.[pt.c];
    if (!cellVal) return;

    if (selected && selected.r === pt.r && selected.c === pt.c) {
      setSelected(null);
      soundManager.playDeselect();
      return;
    }

    if (!selected) {
      setSelected(pt);
      soundManager.playSelect();
      return;
    }

    // Attempting a pair match
    const first = selected;
    const path = findConnectPath(board, first, pt);

    if (!path) {
      // Mismatch or blocked path
      setMoves((m) => m + 1);
      setCombo(0);
      setSelected(null);
      const keys = new Set([`${first.r}:${first.c}`, `${pt.r}:${pt.c}`]);
      setMismatchKeys(keys);
      soundManager.playMismatch();

      if (
        activeStagedLevelConfig &&
        activeStagedLevelConfig.mode === 'moveLimit' &&
        activeStagedLevelConfig.mismatchCostsMove &&
        movesLeft !== null
      ) {
        const nextRemainingMoves = Math.max(0, movesLeft - 1);
        setMovesLeft(nextRemainingMoves);
        if (nextRemainingMoves <= 0) {
          setFailReason('Bạn đã hết lượt di chuyển cho phép (ghép sai bị trừ lượt ở màn này).');
          setStatus('GAME_OVER');
          soundManager.playGameOver();
          clearPikachuProgress();
          return;
        }
      }

      if (mismatchTimerRef.current !== null) window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = window.setTimeout(() => {
        setMismatchKeys(new Set());
      }, 240);
      return;
    }

    // Valid match!
    resolvingRef.current = true;
    const nowMs = Date.now();
    const isChain = nowMs - lastMatchAtRef.current <= 4500;
    const nextCombo = isChain ? combo + 1 : 1;
    lastMatchAtRef.current = nowMs;

    const earnedBase = calculateMatchScore({
      combo: nextCombo,
      difficulty,
      basicMode: playContext === 'classic' ? basicMode : false,
    });
    const earned = activeStagedLevelConfig
      ? Math.round(
          (earnedBase / PIKACHU_DIFFICULTIES[difficulty].scoreMultiplier) *
            activeStagedLevelConfig.scoreMultiplier
        )
      : playContext === 'survival'
      ? Math.round(
          (earnedBase / PIKACHU_DIFFICULTIES[difficulty].scoreMultiplier) *
            currentSurvivalConfig.scoreMultiplier
        )
      : earnedBase;

    const nextScore = score + earned;
    const nextMoves = moves + 1;
    const nextMatched = matchedPairs + 1;
    const nextMovesLeft =
      movesLeft !== null ? Math.max(0, movesLeft - 1) : null;

    setSelected(null);
    setHintPair(null);
    setHintPath(null);
    setCombo(nextCombo);
    setMoves(nextMoves);
    if (nextMovesLeft !== null) {
      setMovesLeft(nextMovesLeft);
    }
    setScore(nextScore);
    setMatchedPairs(nextMatched);
    setActivePath(path);
    setMatchedFlashKeys(new Set([`${first.r}:${first.c}`, `${pt.r}:${pt.c}`]));

    // Timed match bonus (+seconds) & combo streak time bonus (combo >= 3)
    if (activeStagedLevelConfig && remainingSec !== null && totalTimeSec !== null) {
      const matchAdd = activeStagedLevelConfig.timeBonusPerMatchSec ?? 0;
      const comboAdd =
        nextCombo >= 3 && activeStagedLevelConfig.comboTimeBonusSec
          ? activeStagedLevelConfig.comboTimeBonusSec
          : 0;
      const totalAddSec = matchAdd + comboAdd;
      if (totalAddSec > 0) {
        setRemainingSec((prev) =>
          prev !== null ? Math.min(totalTimeSec, prev + totalAddSec) : null
        );
        if (comboAdd > 0 && nextCombo === 3) {
          showNotice(`Chuỗi Combo ×${nextCombo}: thưởng +${comboAdd} giây!`);
        }
      }
    }

    if (!basicMode) {
      const floatId = floatIdRef.current++;
      const midR = (first.r + pt.r) / 2;
      const midC = (first.c + pt.c) / 2;
      setFloatingScores((prev) => [
        ...prev.slice(-4),
        { id: floatId, r: midR, c: midC, points: earned, combo: nextCombo },
      ]);
      const tId = window.setTimeout(() => {
        setFloatingScores((prev) => prev.filter((item) => item.id !== floatId));
        floatTimersRef.current = floatTimersRef.current.filter((id) => id !== tId);
      }, 720);
      floatTimersRef.current.push(tId);
    }
    soundManager.playMatch(nextCombo);
    setRecords(addPikachuMatchedPairsStat(1));

    if (pathTimerRef.current !== null) window.clearTimeout(pathTimerRef.current);
    pathTimerRef.current = window.setTimeout(() => {
      const cleared = board.map((r) => [...r]);
      cleared[first.r][first.c] = null;
      cleared[pt.r][pt.c] = null;

      let nextBoard: BoardMatrix;
      let nextMask = boardMask;
      let cueMechanic: MovementMechanic = 'static';
      let didRotate = false;
      let moveDeltas: Record<string, TileMovementDelta> = {};
      let maxMoveDist = 0;

      if (playContext === 'classic') {
        const classicStep: MovementMechanic =
          classicGravityMode === 'down'
            ? 'fall'
            : classicGravityMode === 'up'
            ? 'rise'
            : classicGravityMode === 'left'
            ? 'shiftLeft'
            : classicGravityMode === 'right'
            ? 'shiftRight'
            : 'static';
        const moved = applyTileMovement({
          board: cleared,
          movement: classicStep,
          matchedPairsTotal: nextMatched,
        });
        nextBoard = moved.board;
        cueMechanic = moved.appliedMovement;
        moveDeltas = moved.moveDeltas;
        maxMoveDist = moved.maxMoveDist;
      } else {
        const moved = applyTileMovement({
          board: cleared,
          mask: boardMask,
          movement: activeMovement,
          movementSequence: activeMovementSequence,
          matchedPairsTotal: nextMatched,
          rotateEveryPairs: activeStagedLevelConfig?.rotateEveryPairs ?? 5,
        });
        nextBoard = moved.board;
        nextMask = moved.mask;
        cueMechanic = moved.appliedMovement;
        didRotate = moved.rotated;
        moveDeltas = moved.moveDeltas;
        maxMoveDist = moved.maxMoveDist;
      }

      // Verify board invariants strictly after movement
      const postCheck = validateBoardState(nextBoard, nextMask);
      if (!postCheck.valid) {
        nextBoard = cleared;
        nextMask = boardMask;
        moveDeltas = {};
        maxMoveDist = 0;
      }

      const remCount = countRemainingTiles(nextBoard);
      setActivePath(null);
      setMatchedFlashKeys(new Set());

      if (remCount === 0) {
        resolvingRef.current = false;
        // Level Won!
        const bonusPoints = calculateWinBonus({
          difficulty,
          basicMode: playContext === 'classic' ? basicMode : false,
          remainingSec,
          elapsedSec,
          hintsUsed,
          shufflesUsed,
        });
        const finalScore = nextScore + bonusPoints;
        setBoard(nextBoard);
        if (nextMask !== boardMask) setBoardMask(nextMask);
        setScore(finalScore);
        setStatus('VICTORY');
        soundManager.playWin();
        clearPikachuProgress();

        if (playContext === 'track') {
          const trackCfg = currentTrackConfig;
          const starsEarned = evaluateCampaignStars(trackCfg, {
            score: finalScore,
            elapsedSec,
            moves: nextMoves,
            hintsUsed,
          });
          const savedRes = saveDifficultyTrackLevelResult({
            trackId: trackDifficulty,
            levelId: trackCfg.levelId,
            stars: starsEarned,
            score: finalScore,
            timeSec: elapsedSec,
            moves: nextMoves,
            maxLevels: DIFFICULTY_TRACK_LEVELS[trackDifficulty].length,
          });
          setTracksProgress(savedRes.allTracks);
          const winRes = recordPikachuWin({
            playerName,
            difficulty: trackDifficulty,
            basicMode: false,
            level: trackCfg.levelId,
            score: finalScore,
            timeSec: elapsedSec,
            moves: nextMoves,
            hintsUsed,
            shufflesUsed,
          });
          setRecords(winRes.records);
          setWinSummary({
            bonusPoints,
            starsEarned,
            isNewBestScore: savedRes.isNewBestScore,
            isNewBestTime: savedRes.isNewBestTime,
          });
        } else if (playContext === 'campaign') {
          const starsEarned = evaluateCampaignStars(currentCampaignConfig, {
            score: finalScore,
            elapsedSec,
            moves: nextMoves,
            hintsUsed,
          });
          const savedRes = saveCampaignLevelResult({
            levelId: currentCampaignConfig.levelId,
            stars: starsEarned,
            score: finalScore,
            timeSec: elapsedSec,
            moves: nextMoves,
            maxLevels: CAMPAIGN_LEVELS.length,
          });
          setCampaignProgress(savedRes.progress);
          const winRes = recordPikachuWin({
            playerName,
            difficulty,
            basicMode: false,
            level: currentCampaignConfig.levelId,
            score: finalScore,
            timeSec: elapsedSec,
            moves: nextMoves,
            hintsUsed,
            shufflesUsed,
          });
          setRecords(winRes.records);
          setWinSummary({
            bonusPoints,
            starsEarned,
            isNewBestScore: savedRes.isNewBestScore,
            isNewBestTime: savedRes.isNewBestTime,
          });
        } else if (playContext === 'survival') {
          const survRes = recordSurvivalProgress({
            streak: survivalStreak,
            score: finalScore,
          });
          const winRes = recordPikachuWin({
            playerName,
            difficulty: 'challenge',
            basicMode: false,
            level: survivalStreak,
            score: finalScore,
            timeSec: elapsedSec,
            moves: nextMoves,
            hintsUsed,
            shufflesUsed,
          });
          setRecords({ ...winRes.records, ...survRes.records });
          setWinSummary({
            bonusPoints,
            starsEarned: 0,
            isNewBestScore: survRes.isNewStreak || winRes.isNewBestScore,
            isNewBestTime: winRes.isNewBestTime,
          });
        } else {
          const winRes = recordPikachuWin({
            playerName,
            difficulty,
            basicMode,
            level,
            score: finalScore,
            timeSec: elapsedSec,
            moves: nextMoves,
            hintsUsed,
            shufflesUsed,
          });
          setRecords(winRes.records);
          setWinSummary({
            bonusPoints,
            starsEarned: 0,
            isNewBestScore: winRes.isNewBestScore,
            isNewBestTime: winRes.isNewBestTime,
          });
        }
        return;
      }

      // Check moveLimit exhaustion ONLY after confirming board is not yet cleared
      if (
        activeStagedLevelConfig &&
        activeStagedLevelConfig.mode === 'moveLimit' &&
        nextMovesLeft !== null &&
        nextMovesLeft <= 0
      ) {
        resolvingRef.current = false;
        setBoard(nextBoard);
        if (nextMask !== boardMask) setBoardMask(nextMask);
        setFailReason('Bạn đã sử dụng hết lượt di chuyển cho phép ở màn này.');
        setStatus('GAME_OVER');
        soundManager.playGameOver();
        clearPikachuProgress();
        return;
      }

      const slideDurationMs = didRotate
        ? 260
        : maxMoveDist > 0
        ? Math.min(320, 165 + maxMoveDist * 26)
        : 0;

      // Deadlock safety check -> safe reshuffle preserving mask & pair invariants
      if (!findValidHintPair(nextBoard)) {
        resolvingRef.current = false;
        nextBoard = shuffleRemainingTilesSafe({
          board: nextBoard,
          mask: nextMask,
          movement: activeMovement,
          movementSequence: activeMovementSequence,
          rotateEveryPairs: activeStagedLevelConfig?.rotateEveryPairs,
        });
        if (!basicMode) {
          setShuffleAnimKey((k) => k + 1);
        }
        showNotice('Không còn nước đi hợp lệ — hệ thống đã tự động xáo trộn.');
        soundManager.playShuffle();
      } else if (!basicMode && (didRotate || maxMoveDist > 0 || cueMechanic !== 'static')) {
        setMovementCue({
          key: moveCueIdRef.current++,
          mechanic: cueMechanic,
          rotated: didRotate,
          moveDeltas: maxMoveDist > 0 ? moveDeltas : undefined,
          durationMs: slideDurationMs || 220,
        });
        if (didRotate) {
          showNotice('Bàn chơi vừa xoay 90°!');
        }
        if (slideDurationMs > 0) {
          if (moveUnlockTimerRef.current !== null) {
            window.clearTimeout(moveUnlockTimerRef.current);
          }
          moveUnlockTimerRef.current = window.setTimeout(() => {
            resolvingRef.current = false;
          }, Math.max(90, slideDurationMs - 40));
        } else {
          resolvingRef.current = false;
        }
      } else {
        resolvingRef.current = false;
      }

      setBoard(nextBoard);
      if (nextMask !== boardMask) {
        setBoardMask(nextMask);
      }
    }, 205);
  };

  const restartCurrentContext = useCallback(() => {
    if (playContext === 'track') {
      startTrackLevel(trackDifficulty, trackLevelId);
    } else if (playContext === 'campaign') {
      startCampaignLevel(campaignLevelId);
    } else if (playContext === 'survival') {
      startSurvivalStage({ stage: 1 });
    } else {
      startClassicRound({
        nextDiff: difficulty,
        nextBasic: basicMode,
        nextPortrait: portraitBoard,
        nextLevel: 1,
      });
    }
  }, [
    playContext,
    trackDifficulty,
    trackLevelId,
    campaignLevelId,
    difficulty,
    basicMode,
    portraitBoard,
    startTrackLevel,
    startCampaignLevel,
    startSurvivalStage,
    startClassicRound,
  ]);

  const requestRestart = () => {
    if ((status === 'PLAYING' || status === 'PAUSED') && (matchedPairs > 0 || moves > 0)) {
      setRestartConfirmOpen(true);
      return;
    }
    restartCurrentContext();
  };

  const handleToggleFullscreen = () => {
    if (!supportsFullscreen) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void arenaRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  const trackBestScore =
    tracksProgress[trackDifficulty]?.levels[trackLevelId]?.bestScore ??
    tracksProgress[trackDifficulty]?.bestScore ??
    records.bestScore;
  const campaignBestScore =
    campaignProgress.levels[campaignLevelId]?.bestScore ?? records.bestScore;
  const headerBestScore =
    playContext === 'track'
      ? Math.max(trackBestScore, score)
      : playContext === 'campaign'
      ? Math.max(campaignBestScore, score)
      : playContext === 'survival'
      ? Math.max(records.bestSurvivalScore, score)
      : records.bestScore;

  const threeStarDesc = useMemo(() => {
    if (!activeStagedLevelConfig) return undefined;
    const t = activeStagedLevelConfig.starThresholds.threeStars;
    const parts: string[] = [];
    if (t.maxTimeSec !== undefined) parts.push(`≤ ${formatDurationMMSS(t.maxTimeSec)}`);
    if (t.maxMoves !== undefined) parts.push(`≤ ${t.maxMoves} lượt`);
    parts.push(`≥ ${t.minScore.toLocaleString('vi-VN')}đ`);
    parts.push(`≤ ${t.maxHints} gợi ý`);
    return parts.join(' · ');
  }, [activeStagedLevelConfig]);

  return (
    <div
      ref={arenaRef}
      className="min-h-full rounded-2xl bg-[radial-gradient(ellipse_at_50%_35%,#114357_0%,#0A2536_55%,#061420_100%)] text-slate-100 border border-cyan-500/20 shadow-xl px-2.5 sm:px-5 py-3 sm:py-4 flex flex-col gap-2.5 sm:gap-3 overflow-x-hidden"
    >
      {/* Top Navigation & Mode Bar */}
      <div className="w-full max-w-[920px] mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) {
                void document.exitFullscreen().catch(() => {});
              }
              onExitToHub();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu Thư giãn</span>
          </button>

          {screenView !== 'HUB' && (
            <button
              type="button"
              onClick={() => setScreenView('HUB')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-cyan-400/35 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Phương thức chơi</span>
            </button>
          )}
        </div>

        {/* Right Quick Controls / Mode Switcher */}
        {screenView === 'HUB' ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLeaderboardOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-amber-400/35 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 transition-colors cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-300" />
              <span>Bảng xếp hạng</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-300" />
              <span>Cài đặt</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {(['easy', 'normal', 'hard'] as DifficultyTrackId[]).map((tid) => {
              const meta = DIFFICULTY_TRACK_META[tid];
              const isActive =
                screenView === 'PLAYING' && playContext === 'track' && trackDifficulty === tid;
              const Icon = tid === 'easy' ? Shield : tid === 'normal' ? Zap : Swords;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => {
                    const tp = tracksProgress[tid];
                    const nextId = Math.min(30, tp.currentLevelId || tp.highestUnlockedLevel);
                    startTrackLevel(tid, nextId);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-extrabold rounded-lg border transition-colors cursor-pointer ${
                    isActive
                      ? meta.badgeClass
                      : 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{meta.shortLabel}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                if (screenView === 'LEVEL_SELECT') {
                  setScreenView(board.length > 0 ? 'PLAYING' : 'HUB');
                } else {
                  setLevelSelectRequestedTab(
                    playContext === 'campaign' ? 'campaign' : trackDifficulty
                  );
                  setScreenView('LEVEL_SELECT');
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold rounded-lg border transition-colors cursor-pointer ${
                screenView === 'LEVEL_SELECT' || playContext === 'campaign'
                  ? 'border-amber-300/60 bg-amber-400/20 text-amber-200 hover:bg-amber-400/30'
                  : 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{screenView === 'LEVEL_SELECT' ? 'Đang chọn màn' : 'Chọn màn'}</span>
            </button>

            <button
              type="button"
              onClick={() => startSurvivalStage({ stage: 1 })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                screenView === 'PLAYING' && playContext === 'survival'
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                  : 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-200'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-rose-300" />
              <span>Sinh tồn</span>
            </button>

            <button
              type="button"
              onClick={() =>
                startClassicRound({
                  nextDiff: difficulty,
                  nextBasic: basicMode,
                  nextPortrait: portraitBoard,
                  nextLevel: 1,
                })
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                screenView === 'PLAYING' && playContext === 'classic'
                  ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                  : 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-200'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5 text-sky-300" />
              <span>Chơi tự do</span>
            </button>
          </div>
        )}
      </div>

      {screenView === 'HUB' ? (
        <PikachuModeHub
          tracksProgress={tracksProgress}
          campaignProgress={campaignProgress}
          records={records}
          defaultClassicDifficulty={difficulty}
          defaultClassicBasicMode={basicMode}
          defaultClassicPortrait={portraitBoard}
          onStartTrackLevel={(tid, lvlId) => startTrackLevel(tid, lvlId)}
          onOpenTrackLevelSelect={(tid) => {
            setLevelSelectRequestedTab(tid);
            setScreenView('LEVEL_SELECT');
          }}
          onStartCampaignLevel={(lvlId) => startCampaignLevel(lvlId)}
          onOpenCampaignLevelSelect={() => {
            setLevelSelectRequestedTab('campaign');
            setScreenView('LEVEL_SELECT');
          }}
          onStartSurvival={() => startSurvivalStage({ stage: 1 })}
          onStartClassicFreePlay={(opts) => {
            savePikachuSettings({
              difficulty: opts.difficulty,
              basicMode: opts.basicMode,
              soundEnabled,
              spritePackId: initialSettings.spritePackId,
            });
            startClassicRound({
              nextDiff: opts.difficulty,
              nextBasic: opts.basicMode,
              nextPortrait: opts.portraitBoard,
              nextLevel: 1,
            });
          }}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
        />
      ) : screenView === 'LEVEL_SELECT' ? (
        <LevelSelectView
          requestedTab={levelSelectRequestedTab}
          activePlayContext={playContext}
          activeTrackDifficulty={trackDifficulty}
          activeTrackLevelId={trackLevelId}
          tracksProgress={tracksProgress}
          campaignProgress={campaignProgress}
          records={records}
          activeLevelId={campaignLevelId}
          onSelectTrackLevel={(tid, lvlId) => startTrackLevel(tid, lvlId)}
          onSelectLevel={(id) => startCampaignLevel(id)}
          onStartSurvival={() => startSurvivalStage({ stage: 1 })}
          onStartClassicFreePlay={() =>
            startClassicRound({
              nextDiff: difficulty,
              nextBasic: basicMode,
              nextPortrait: portraitBoard,
              nextLevel: 1,
            })
          }
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
        />
      ) : (
        <>
          {/* HUD Metrics & Progress Bar */}
          <GameHeader
            playContext={playContext}
            trackDifficulty={trackDifficulty}
            level={level}
            levelName={activeStagedLevelConfig?.name}
            chapterTitle={playContext === 'campaign' ? currentChapter.title : undefined}
            campaignMode={activeStagedLevelConfig?.mode}
            boardShape={activeBoardShape}
            movement={activeMovement}
            movementSequence={activeMovementSequence}
            nextCycleStep={nextCycleStep}
            survivalStreak={survivalStreak}
            shufflesLeft={shufflesLeft}
            score={score}
            bestScore={headerBestScore}
            moves={moves}
            movesLeft={movesLeft}
            moveLimit={moveLimit}
            matchedPairs={matchedPairs}
            initialPairs={initialPairs}
            remainingSec={remainingSec}
            totalTimeSec={totalTimeSec}
            elapsedSec={elapsedSec}
            difficulty={difficulty}
            basicMode={basicMode}
            gravityMode={classicGravityMode}
            combo={combo}
            onOpenLeaderboard={() => setLeaderboardOpen(true)}
          />

          {/* Non-blocking live notice banner */}
          {noticeBanner && (
            <div
              role="status"
              className="w-full max-w-[876px] mx-auto flex items-center justify-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 text-center"
            >
              <Info className="w-4 h-4 shrink-0 text-sky-300" />
              <span>{noticeBanner}</span>
            </div>
          )}

          {/* Center Game Grid */}
          <PikachuBoard
            board={board}
            mask={boardMask}
            spriteMap={spriteMap}
            selected={selected}
            hintPair={hintPair}
            hintPath={hintPath}
            activePath={activePath}
            matchedFlashKeys={matchedFlashKeys}
            mismatchKeys={mismatchKeys}
            floatingScores={floatingScores}
            shuffleAnimKey={shuffleAnimKey}
            movementCue={movementCue}
            basicMode={basicMode}
            paused={status === 'PAUSED'}
            onTileSelect={handleTileSelect}
            onResume={() => setStatus('PLAYING')}
            onRestart={requestRestart}
            onExitToHub={onExitToHub}
          />

          {/* Bottom Arcade Controls */}
          <GameControls
            playContext={playContext}
            soundEnabled={soundEnabled}
            shufflesLeft={shufflesLeft}
            hintsLeft={hintsLeft}
            basicMode={basicMode}
            paused={status === 'PAUSED'}
            isFullscreen={isFullscreen}
            supportsFullscreen={supportsFullscreen}
            onToggleSound={handleToggleSound}
            onShuffle={() => handleShuffle(false)}
            onHint={handleHint}
            onToggleBasicMode={handleToggleBasicMode}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenLevelSelect={() => {
              setLevelSelectRequestedTab(
                playContext === 'campaign' ? 'campaign' : trackDifficulty
              );
              setScreenView('LEVEL_SELECT');
            }}
            onTogglePause={() => setStatus((s) => (s === 'PAUSED' ? 'PLAYING' : 'PAUSED'))}
            onRestart={requestRestart}
            onToggleFullscreen={handleToggleFullscreen}
          />
        </>
      )}

      {/* Settings Modal */}
      <GameSettingsModal
        open={settingsOpen}
        playContext={playContext}
        difficulty={difficulty}
        basicMode={basicMode}
        soundEnabled={soundEnabled}
        portraitBoard={portraitBoard}
        playerName={playerName}
        onClose={() => setSettingsOpen(false)}
        onApply={(next) => {
          setSettingsOpen(false);
          setSoundEnabled(next.soundEnabled);
          soundManager.setEnabled(next.soundEnabled);
          onSyncGlobalSound(next.soundEnabled);
          setPlayerName(next.playerName);
          setDifficulty(next.difficulty);
          setPortraitBoard(next.portraitBoard);
          savePikachuSettings({
            difficulty: next.difficulty,
            basicMode: next.basicMode,
            soundEnabled: next.soundEnabled,
            spritePackId: initialSettings.spritePackId,
          });
          saveGlobalRelaxSettings({
            soundEnabled: next.soundEnabled,
            playerName: next.playerName,
          });

          if (next.restartRequired) {
            startClassicRound({
              nextDiff: next.difficulty,
              nextBasic: next.basicMode,
              nextPortrait: next.portraitBoard,
              nextLevel: 1,
            });
          } else if (playContext === 'classic' && next.basicMode !== basicMode) {
            setBasicMode(next.basicMode);
            if (next.basicMode) {
              setRemainingSec(null);
              setTotalTimeSec(null);
            } else {
              const cfg = PIKACHU_DIFFICULTIES[next.difficulty];
              setRemainingSec(
                cfg.timeLimitSec ? Math.max(60, cfg.timeLimitSec - elapsedSec) : null
              );
              setTotalTimeSec(cfg.timeLimitSec);
            }
          } else {
            setBasicMode(next.basicMode);
          }
        }}
      />

      {/* Leaderboard Modal */}
      <LeaderboardModal
        open={leaderboardOpen}
        records={records}
        onClose={() => setLeaderboardOpen(false)}
      />

      {/* Victory / Game Over Modal */}
      {(status === 'VICTORY' || status === 'GAME_OVER') && (
        <GameResultModal
          status={status}
          playContext={playContext}
          trackDifficulty={trackDifficulty}
          level={level}
          levelName={activeStagedLevelConfig?.name}
          starsEarned={winSummary.starsEarned}
          starThreeTargetDesc={threeStarDesc}
          score={score}
          bonusPoints={winSummary.bonusPoints}
          elapsedSec={elapsedSec}
          moves={moves}
          hintsUsed={hintsUsed}
          shufflesUsed={shufflesUsed}
          isNewBestScore={winSummary.isNewBestScore}
          isNewBestTime={winSummary.isNewBestTime}
          failReason={failReason}
          hasNextLevel={
            playContext === 'track'
              ? trackLevelId < DIFFICULTY_TRACK_LEVELS[trackDifficulty].length
              : playContext === 'campaign'
              ? campaignLevelId < CAMPAIGN_LEVELS.length
              : true
          }
          basicMode={basicMode}
          onNextLevel={() => {
            if (playContext === 'track') {
              startTrackLevel(
                trackDifficulty,
                Math.min(
                  DIFFICULTY_TRACK_LEVELS[trackDifficulty].length,
                  trackLevelId + 1
                )
              );
            } else if (playContext === 'campaign') {
              startCampaignLevel(Math.min(CAMPAIGN_LEVELS.length, campaignLevelId + 1));
            } else if (playContext === 'survival') {
              startSurvivalStage({
                stage: survivalStreak + 1,
                carryScore: score,
                carryRemainingSec: remainingSec ?? 60,
              });
            } else {
              startClassicRound({
                nextDiff: difficulty,
                nextBasic: basicMode,
                nextPortrait: portraitBoard,
                nextLevel: level + 1,
                carryScore: score,
              });
            }
          }}
          onRestart={restartCurrentContext}
          onOpenLevelSelect={() => {
            setLevelSelectRequestedTab(
              playContext === 'campaign' ? 'campaign' : trackDifficulty
            );
            setStatus('PLAYING');
            setScreenView('LEVEL_SELECT');
          }}
          onExitToHub={onExitToHub}
        />
      )}

      {/* Unfinished Round Restart Confirmation */}
      {restartConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận chơi lại"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRestartConfirmOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/25 bg-[#0D2130] text-slate-100 p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold font-display text-white">
              Xác nhận tạo bàn chơi mới?
            </h3>
            <p className="text-xs leading-relaxed text-slate-300">
              Ván chơi hiện tại chưa hoàn thành. Khi chơi lại, điểm số và lượt đi của ván này sẽ
              được đặt lại từ đầu (kỷ lục cá nhân và tiến trình màn vẫn được giữ nguyên).
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRestartConfirmOpen(false)}
                className="px-4 py-2 text-xs font-bold rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
              >
                Tiếp tục ván này
              </button>
              <button
                type="button"
                onClick={() => {
                  setRestartConfirmOpen(false);
                  restartCurrentContext();
                }}
                className="px-4 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
              >
                Chơi bàn mới
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
