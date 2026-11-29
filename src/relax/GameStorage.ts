export type PikachuDifficulty = 'easy' | 'normal' | 'hard' | 'challenge';

export interface RelaxGlobalSettings {
  soundEnabled: boolean;
  playerName: string;
}

export interface PikachuGameSettings {
  difficulty: PikachuDifficulty;
  basicMode: boolean;
  soundEnabled: boolean;
  spritePackId: string;
}

export interface PikachuLeaderboardEntry {
  id: string;
  playerName: string;
  difficulty: PikachuDifficulty;
  basicMode: boolean;
  level: number;
  score: number;
  timeSec: number;
  moves: number;
  hintsUsed: number;
  shufflesUsed: number;
  achievedAt: string;
}

export interface DifficultyRecord {
  bestScore: number;
  bestTimeSec: number | null;
}

export interface PikachuRecords {
  bestScore: number;
  bestTimeSec: number | null;
  totalPlayed: number;
  totalWins: number;
  totalMatchedPairs: number;
  bestSurvivalStreak: number;
  bestSurvivalScore: number;
  bestByDifficulty: Record<PikachuDifficulty, DifficultyRecord>;
  leaderboard: PikachuLeaderboardEntry[];
}

export interface CampaignLevelRecord {
  levelId: number;
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  bestScore: number;
  bestTimeSec: number | null;
  bestMoves: number | null;
  lastPlayedAt: string;
}

export interface PikachuCampaignProgress {
  highestUnlockedLevel: number;
  totalStars: number;
  levels: Record<number, CampaignLevelRecord>;
}

export type DifficultyTrackId = 'easy' | 'normal' | 'hard';

export interface DifficultyTrackProgress extends PikachuCampaignProgress {
  trackId: DifficultyTrackId;
  currentLevelId: number;
  bestScore: number;
  bestTimeSec: number | null;
  totalWins: number;
}

export type AllDifficultyTracksProgress = Record<
  DifficultyTrackId,
  DifficultyTrackProgress
>;

export type PikachuPlayContext = 'track' | 'classic' | 'campaign' | 'survival';

export interface PikachuSavedProgress {
  playContext?: PikachuPlayContext;
  trackDifficulty?: DifficultyTrackId;
  trackLevelId?: number;
  campaignLevelId?: number;
  survivalStreak?: number;
  difficulty: PikachuDifficulty;
  basicMode: boolean;
  level: number;
  rows: number;
  cols: number;
  board: (string | null)[][];
  mask?: boolean[][];
  score: number;
  moves: number;
  movesLeft?: number | null;
  hintsUsed: number;
  shufflesUsed: number;
  combo: number;
  elapsedSec: number;
  remainingSec: number | null;
  totalTimeSec?: number | null;
  initialPairs: number;
  matchedPairs: number;
  paused?: boolean;
  savedAt: string;
}

const GLOBAL_SETTINGS_KEY = 'relax_games_global_settings';
const PIKACHU_SETTINGS_KEY = 'relax_games_pikachu_settings';
const PIKACHU_RECORDS_KEY = 'relax_games_pikachu_records';
const PIKACHU_PROGRESS_KEY = 'relax_games_pikachu_progress';
const PIKACHU_CAMPAIGN_KEY = 'relax_games_pikachu_campaign';
const PIKACHU_TRACKS_KEY = 'relax_games_pikachu_tracks_v1';

export const DEFAULT_GLOBAL_SETTINGS: RelaxGlobalSettings = {
  soundEnabled: true,
  playerName: 'Kỹ thuật viên',
};

export const DEFAULT_PIKACHU_SETTINGS: PikachuGameSettings = {
  difficulty: 'normal',
  basicMode: false,
  soundEnabled: true,
  spritePackId: 'kanto-retro',
};

export const DEFAULT_PIKACHU_RECORDS: PikachuRecords = {
  bestScore: 0,
  bestTimeSec: null,
  totalPlayed: 0,
  totalWins: 0,
  totalMatchedPairs: 0,
  bestSurvivalStreak: 0,
  bestSurvivalScore: 0,
  bestByDifficulty: {
    easy: { bestScore: 0, bestTimeSec: null },
    normal: { bestScore: 0, bestTimeSec: null },
    hard: { bestScore: 0, bestTimeSec: null },
    challenge: { bestScore: 0, bestTimeSec: null },
  },
  leaderboard: [],
};

export const DEFAULT_CAMPAIGN_PROGRESS: PikachuCampaignProgress = {
  highestUnlockedLevel: 1,
  totalStars: 0,
  levels: {},
};

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function normalizeDifficulty(val: unknown): PikachuDifficulty {
  if (val === 'easy' || val === 'normal' || val === 'hard' || val === 'challenge') {
    return val;
  }
  return 'normal';
}

export function loadGlobalRelaxSettings(): RelaxGlobalSettings {
  const parsed = safeReadJson<Partial<RelaxGlobalSettings>>(GLOBAL_SETTINGS_KEY);
  if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_GLOBAL_SETTINGS };
  return {
    soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    playerName:
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 32)
        : DEFAULT_GLOBAL_SETTINGS.playerName,
  };
}

export function saveGlobalRelaxSettings(settings: RelaxGlobalSettings): void {
  safeWriteJson(GLOBAL_SETTINGS_KEY, {
    soundEnabled: Boolean(settings.soundEnabled),
    playerName:
      (settings.playerName || '').trim().slice(0, 32) || DEFAULT_GLOBAL_SETTINGS.playerName,
  });
}

export function loadPikachuSettings(): PikachuGameSettings {
  const parsed = safeReadJson<Partial<PikachuGameSettings>>(PIKACHU_SETTINGS_KEY);
  if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PIKACHU_SETTINGS };
  return {
    difficulty: normalizeDifficulty(parsed.difficulty),
    basicMode: Boolean(parsed.basicMode),
    soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    spritePackId:
      typeof parsed.spritePackId === 'string' && parsed.spritePackId
        ? parsed.spritePackId
        : 'kanto-retro',
  };
}

export function savePikachuSettings(settings: PikachuGameSettings): void {
  safeWriteJson(PIKACHU_SETTINGS_KEY, settings);
}

export function loadPikachuRecords(): PikachuRecords {
  const parsed = safeReadJson<Partial<PikachuRecords>>(PIKACHU_RECORDS_KEY);
  if (!parsed || typeof parsed !== 'object') {
    return {
      ...DEFAULT_PIKACHU_RECORDS,
      bestByDifficulty: { ...DEFAULT_PIKACHU_RECORDS.bestByDifficulty },
      leaderboard: [],
    };
  }
  const byDiff = parsed.bestByDifficulty || ({} as Partial<Record<PikachuDifficulty, DifficultyRecord>>);
  const cleanDiff = (d: PikachuDifficulty): DifficultyRecord => {
    const rec = byDiff[d];
    return {
      bestScore: typeof rec?.bestScore === 'number' && rec.bestScore >= 0 ? rec.bestScore : 0,
      bestTimeSec:
        typeof rec?.bestTimeSec === 'number' && rec.bestTimeSec >= 0 ? rec.bestTimeSec : null,
    };
  };
  const leaderboard = Array.isArray(parsed.leaderboard)
    ? parsed.leaderboard
        .filter(
          (e): e is PikachuLeaderboardEntry =>
            Boolean(e) &&
            typeof e.id === 'string' &&
            typeof e.score === 'number' &&
            typeof e.timeSec === 'number'
        )
        .slice(0, 50)
    : [];

  return {
    bestScore: typeof parsed.bestScore === 'number' && parsed.bestScore >= 0 ? parsed.bestScore : 0,
    bestTimeSec:
      typeof parsed.bestTimeSec === 'number' && parsed.bestTimeSec >= 0
        ? parsed.bestTimeSec
        : null,
    totalPlayed:
      typeof parsed.totalPlayed === 'number' && parsed.totalPlayed >= 0 ? parsed.totalPlayed : 0,
    totalWins:
      typeof parsed.totalWins === 'number' && parsed.totalWins >= 0 ? parsed.totalWins : 0,
    totalMatchedPairs:
      typeof parsed.totalMatchedPairs === 'number' && parsed.totalMatchedPairs >= 0
        ? parsed.totalMatchedPairs
        : 0,
    bestSurvivalStreak:
      typeof parsed.bestSurvivalStreak === 'number' && parsed.bestSurvivalStreak >= 0
        ? parsed.bestSurvivalStreak
        : 0,
    bestSurvivalScore:
      typeof parsed.bestSurvivalScore === 'number' && parsed.bestSurvivalScore >= 0
        ? parsed.bestSurvivalScore
        : 0,
    bestByDifficulty: {
      easy: cleanDiff('easy'),
      normal: cleanDiff('normal'),
      hard: cleanDiff('hard'),
      challenge: cleanDiff('challenge'),
    },
    leaderboard,
  };
}

export function savePikachuRecords(records: PikachuRecords): void {
  safeWriteJson(PIKACHU_RECORDS_KEY, records);
}

export function recordPikachuRoundStart(): PikachuRecords {
  const current = loadPikachuRecords();
  const next: PikachuRecords = {
    ...current,
    totalPlayed: current.totalPlayed + 1,
  };
  savePikachuRecords(next);
  return next;
}

export function addPikachuMatchedPairsStat(pairsDelta: number): PikachuRecords {
  const current = loadPikachuRecords();
  const next: PikachuRecords = {
    ...current,
    totalMatchedPairs: current.totalMatchedPairs + Math.max(0, pairsDelta),
  };
  savePikachuRecords(next);
  return next;
}

export function recordPikachuWin(params: {
  playerName: string;
  difficulty: PikachuDifficulty;
  basicMode: boolean;
  level: number;
  score: number;
  timeSec: number;
  moves: number;
  hintsUsed: number;
  shufflesUsed: number;
}): { records: PikachuRecords; isNewBestScore: boolean; isNewBestTime: boolean } {
  const current = loadPikachuRecords();
  const isNewBestScore = params.score > current.bestScore;
  const isNewBestTime =
    current.bestTimeSec === null || params.timeSec < current.bestTimeSec;

  const prevDiff = current.bestByDifficulty[params.difficulty];
  const nextDiff: DifficultyRecord = {
    bestScore: Math.max(prevDiff.bestScore, params.score),
    bestTimeSec:
      prevDiff.bestTimeSec === null
        ? params.timeSec
        : Math.min(prevDiff.bestTimeSec, params.timeSec),
  };

  const entry: PikachuLeaderboardEntry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    playerName: (params.playerName || '').trim() || DEFAULT_GLOBAL_SETTINGS.playerName,
    difficulty: params.difficulty,
    basicMode: params.basicMode,
    level: params.level,
    score: params.score,
    timeSec: params.timeSec,
    moves: params.moves,
    hintsUsed: params.hintsUsed,
    shufflesUsed: params.shufflesUsed,
    achievedAt: new Date().toISOString(),
  };

  const leaderboard = [entry, ...current.leaderboard]
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.timeSec - b.timeSec))
    .slice(0, 30);

  const next: PikachuRecords = {
    ...current,
    bestScore: Math.max(current.bestScore, params.score),
    bestTimeSec:
      current.bestTimeSec === null
        ? params.timeSec
        : Math.min(current.bestTimeSec, params.timeSec),
    totalWins: current.totalWins + 1,
    bestByDifficulty: {
      ...current.bestByDifficulty,
      [params.difficulty]: nextDiff,
    },
    leaderboard,
  };

  savePikachuRecords(next);
  return { records: next, isNewBestScore, isNewBestTime };
}

export function loadPikachuProgress(): PikachuSavedProgress | null {
  const parsed = safeReadJson<PikachuSavedProgress>(PIKACHU_PROGRESS_KEY);
  if (!parsed || typeof parsed !== 'object') return null;
  if (!Array.isArray(parsed.board) || parsed.board.length === 0) return null;
  if (typeof parsed.rows !== 'number' || typeof parsed.cols !== 'number') return null;
  return parsed;
}

export function savePikachuProgress(progress: PikachuSavedProgress): void {
  safeWriteJson(PIKACHU_PROGRESS_KEY, progress);
}

export function clearPikachuProgress(): void {
  try {
    localStorage.removeItem(PIKACHU_PROGRESS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function recordSurvivalProgress(params: {
  streak: number;
  score: number;
}): { records: PikachuRecords; isNewStreak: boolean } {
  const current = loadPikachuRecords();
  const isNewStreak = params.streak > current.bestSurvivalStreak;
  const next: PikachuRecords = {
    ...current,
    bestSurvivalStreak: Math.max(current.bestSurvivalStreak, params.streak),
    bestSurvivalScore: Math.max(current.bestSurvivalScore, params.score),
  };
  savePikachuRecords(next);
  return { records: next, isNewStreak };
}

export function loadPikachuCampaignProgress(): PikachuCampaignProgress {
  const parsed = safeReadJson<Partial<PikachuCampaignProgress>>(PIKACHU_CAMPAIGN_KEY);
  if (!parsed || typeof parsed !== 'object') {
    return { highestUnlockedLevel: 1, totalStars: 0, levels: {} };
  }
  const cleanLevels: Record<number, CampaignLevelRecord> = {};
  let starsSum = 0;
  if (parsed.levels && typeof parsed.levels === 'object') {
    for (const [k, raw] of Object.entries(parsed.levels)) {
      const id = Number(k);
      if (!Number.isInteger(id) || id < 1 || !raw || typeof raw !== 'object') continue;
      const stars: 0 | 1 | 2 | 3 =
        raw.stars === 3 ? 3 : raw.stars === 2 ? 2 : raw.stars === 1 ? 1 : 0;
      starsSum += stars;
      cleanLevels[id] = {
        levelId: id,
        completed: Boolean(raw.completed),
        stars,
        bestScore: typeof raw.bestScore === 'number' && raw.bestScore >= 0 ? raw.bestScore : 0,
        bestTimeSec:
          typeof raw.bestTimeSec === 'number' && raw.bestTimeSec >= 0 ? raw.bestTimeSec : null,
        bestMoves: typeof raw.bestMoves === 'number' && raw.bestMoves >= 0 ? raw.bestMoves : null,
        lastPlayedAt:
          typeof raw.lastPlayedAt === 'string' ? raw.lastPlayedAt : new Date().toISOString(),
      };
    }
  }
  const unlocked =
    typeof parsed.highestUnlockedLevel === 'number' && parsed.highestUnlockedLevel >= 1
      ? Math.floor(parsed.highestUnlockedLevel)
      : 1;
  return {
    highestUnlockedLevel: unlocked,
    totalStars: starsSum,
    levels: cleanLevels,
  };
}

export function saveCampaignLevelResult(params: {
  levelId: number;
  stars: 1 | 2 | 3;
  score: number;
  timeSec: number;
  moves: number;
  maxLevels: number;
}): { progress: PikachuCampaignProgress; isNewBestScore: boolean; isNewBestTime: boolean } {
  const current = loadPikachuCampaignProgress();
  const prev = current.levels[params.levelId];
  const isNewBestScore = !prev || params.score > prev.bestScore;
  const isNewBestTime =
    !prev || prev.bestTimeSec === null || params.timeSec < prev.bestTimeSec;

  const updatedRecord: CampaignLevelRecord = {
    levelId: params.levelId,
    completed: true,
    stars: Math.max(prev?.stars ?? 0, params.stars) as 1 | 2 | 3,
    bestScore: Math.max(prev?.bestScore ?? 0, params.score),
    bestTimeSec:
      prev?.bestTimeSec !== null && prev?.bestTimeSec !== undefined
        ? Math.min(prev.bestTimeSec, params.timeSec)
        : params.timeSec,
    bestMoves:
      prev?.bestMoves !== null && prev?.bestMoves !== undefined
        ? Math.min(prev.bestMoves, params.moves)
        : params.moves,
    lastPlayedAt: new Date().toISOString(),
  };

  const nextLevels: Record<number, CampaignLevelRecord> = {
    ...current.levels,
    [params.levelId]: updatedRecord,
  };

  let totalStars = 0;
  for (const rec of Object.values(nextLevels)) {
    totalStars += rec.stars;
  }

  const nextUnlocked = Math.min(
    params.maxLevels,
    Math.max(current.highestUnlockedLevel, params.levelId + 1)
  );

  const nextProgress: PikachuCampaignProgress = {
    highestUnlockedLevel: nextUnlocked,
    totalStars,
    levels: nextLevels,
  };
  safeWriteJson(PIKACHU_CAMPAIGN_KEY, nextProgress);
  return { progress: nextProgress, isNewBestScore, isNewBestTime };
}

function createEmptyTrackProgress(trackId: DifficultyTrackId): DifficultyTrackProgress {
  return {
    trackId,
    highestUnlockedLevel: 1,
    currentLevelId: 1,
    totalStars: 0,
    bestScore: 0,
    bestTimeSec: null,
    totalWins: 0,
    levels: {},
  };
}

function normalizeTrackProgress(
  trackId: DifficultyTrackId,
  rawTrack: Partial<DifficultyTrackProgress> | undefined
): DifficultyTrackProgress {
  if (!rawTrack || typeof rawTrack !== 'object') {
    return createEmptyTrackProgress(trackId);
  }
  const cleanLevels: Record<number, CampaignLevelRecord> = {};
  let starsSum = 0;
  let bestScore = typeof rawTrack.bestScore === 'number' && rawTrack.bestScore >= 0 ? rawTrack.bestScore : 0;
  let bestTimeSec: number | null =
    typeof rawTrack.bestTimeSec === 'number' && rawTrack.bestTimeSec >= 0 ? rawTrack.bestTimeSec : null;

  if (rawTrack.levels && typeof rawTrack.levels === 'object') {
    for (const [k, raw] of Object.entries(rawTrack.levels)) {
      const id = Number(k);
      if (!Number.isInteger(id) || id < 1 || !raw || typeof raw !== 'object') continue;
      const stars: 0 | 1 | 2 | 3 =
        raw.stars === 3 ? 3 : raw.stars === 2 ? 2 : raw.stars === 1 ? 1 : 0;
      starsSum += stars;
      const lvlScore = typeof raw.bestScore === 'number' && raw.bestScore >= 0 ? raw.bestScore : 0;
      const lvlTime =
        typeof raw.bestTimeSec === 'number' && raw.bestTimeSec >= 0 ? raw.bestTimeSec : null;
      bestScore = Math.max(bestScore, lvlScore);
      if (lvlTime !== null) {
        bestTimeSec = bestTimeSec === null ? lvlTime : Math.min(bestTimeSec, lvlTime);
      }
      cleanLevels[id] = {
        levelId: id,
        completed: Boolean(raw.completed),
        stars,
        bestScore: lvlScore,
        bestTimeSec: lvlTime,
        bestMoves: typeof raw.bestMoves === 'number' && raw.bestMoves >= 0 ? raw.bestMoves : null,
        lastPlayedAt:
          typeof raw.lastPlayedAt === 'string' ? raw.lastPlayedAt : new Date().toISOString(),
      };
    }
  }

  const highestUnlockedLevel =
    typeof rawTrack.highestUnlockedLevel === 'number' && rawTrack.highestUnlockedLevel >= 1
      ? Math.floor(rawTrack.highestUnlockedLevel)
      : 1;
  const currentLevelId =
    typeof rawTrack.currentLevelId === 'number' && rawTrack.currentLevelId >= 1
      ? Math.min(highestUnlockedLevel, Math.floor(rawTrack.currentLevelId))
      : highestUnlockedLevel;

  return {
    trackId,
    highestUnlockedLevel,
    currentLevelId,
    totalStars: starsSum,
    bestScore,
    bestTimeSec,
    totalWins:
      typeof rawTrack.totalWins === 'number' && rawTrack.totalWins >= 0
        ? Math.floor(rawTrack.totalWins)
        : Object.values(cleanLevels).filter((l) => l.completed).length,
    levels: cleanLevels,
  };
}

export function loadAllDifficultyTracksProgress(): AllDifficultyTracksProgress {
  const parsed = safeReadJson<Partial<Record<DifficultyTrackId, Partial<DifficultyTrackProgress>>>>(
    PIKACHU_TRACKS_KEY
  );
  return {
    easy: normalizeTrackProgress('easy', parsed?.easy),
    normal: normalizeTrackProgress('normal', parsed?.normal),
    hard: normalizeTrackProgress('hard', parsed?.hard),
  };
}

export function saveDifficultyTrackCurrentLevel(
  trackId: DifficultyTrackId,
  levelId: number
): AllDifficultyTracksProgress {
  const all = loadAllDifficultyTracksProgress();
  const track = all[trackId];
  const nextAll: AllDifficultyTracksProgress = {
    ...all,
    [trackId]: {
      ...track,
      currentLevelId: Math.max(1, Math.min(track.highestUnlockedLevel, levelId)),
    },
  };
  safeWriteJson(PIKACHU_TRACKS_KEY, nextAll);
  return nextAll;
}

export function saveDifficultyTrackLevelResult(params: {
  trackId: DifficultyTrackId;
  levelId: number;
  stars: 1 | 2 | 3;
  score: number;
  timeSec: number;
  moves: number;
  maxLevels: number;
}): {
  allTracks: AllDifficultyTracksProgress;
  isNewBestScore: boolean;
  isNewBestTime: boolean;
} {
  const all = loadAllDifficultyTracksProgress();
  const current = all[params.trackId];
  const prev = current.levels[params.levelId];
  const isNewBestScore = !prev || params.score > prev.bestScore;
  const isNewBestTime =
    !prev || prev.bestTimeSec === null || params.timeSec < prev.bestTimeSec;

  const updatedRecord: CampaignLevelRecord = {
    levelId: params.levelId,
    completed: true,
    stars: Math.max(prev?.stars ?? 0, params.stars) as 1 | 2 | 3,
    bestScore: Math.max(prev?.bestScore ?? 0, params.score),
    bestTimeSec:
      prev?.bestTimeSec !== null && prev?.bestTimeSec !== undefined
        ? Math.min(prev.bestTimeSec, params.timeSec)
        : params.timeSec,
    bestMoves:
      prev?.bestMoves !== null && prev?.bestMoves !== undefined
        ? Math.min(prev.bestMoves, params.moves)
        : params.moves,
    lastPlayedAt: new Date().toISOString(),
  };

  const nextLevels: Record<number, CampaignLevelRecord> = {
    ...current.levels,
    [params.levelId]: updatedRecord,
  };

  let totalStars = 0;
  for (const rec of Object.values(nextLevels)) {
    totalStars += rec.stars;
  }

  const nextUnlocked = Math.min(
    params.maxLevels,
    Math.max(current.highestUnlockedLevel, params.levelId + 1)
  );
  const nextCurrent = Math.min(params.maxLevels, params.levelId + 1);

  const updatedTrack: DifficultyTrackProgress = {
    ...current,
    highestUnlockedLevel: nextUnlocked,
    currentLevelId: Math.min(nextUnlocked, nextCurrent),
    totalStars,
    bestScore: Math.max(current.bestScore, params.score),
    bestTimeSec:
      current.bestTimeSec === null
        ? params.timeSec
        : Math.min(current.bestTimeSec, params.timeSec),
    totalWins: current.totalWins + 1,
    levels: nextLevels,
  };

  const nextAll: AllDifficultyTracksProgress = {
    ...all,
    [params.trackId]: updatedTrack,
  };
  safeWriteJson(PIKACHU_TRACKS_KEY, nextAll);
  return { allTracks: nextAll, isNewBestScore, isNewBestTime };
}
