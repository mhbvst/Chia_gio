import type {
  SolitaireBoardState,
  SolitaireCard,
  SolitaireDrawMode,
  SolitaireGameMode,
  SolitaireHint,
  SolitaireLocation,
  SolitaireRank,
  SolitaireRecycleLimit,
  SolitaireSuit,
} from './SolitaireTypes';

export const FOUNDATION_SUITS: readonly [
  SolitaireSuit,
  SolitaireSuit,
  SolitaireSuit,
  SolitaireSuit
] = ['hearts', 'diamonds', 'clubs', 'spades'];

export const SUIT_NAMES_VN: Record<SolitaireSuit, string> = {
  hearts: 'Cơ',
  diamonds: 'Rô',
  clubs: 'Chuồn',
  spades: 'Bích',
};

export function isRedSuit(suit: SolitaireSuit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function formatRankLabel(rank: SolitaireRank): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export function formatCardShort(card: Pick<SolitaireCard, 'rank' | 'suit'>): string {
  const sym: Record<SolitaireSuit, string> = {
    hearts: '♥',
    diamonds: '♦',
    clubs: '♣',
    spades: '♠',
  };
  return `${formatRankLabel(card.rank)}${sym[card.suit]}`;
}

export function formatSolitaireTime(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function getSolitaireDailyDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export function getDailySolitaireSeed(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1337;
}

function createPrng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStandard52Deck(): SolitaireCard[] {
  const deck: SolitaireCard[] = [];
  const suits: SolitaireSuit[] = ['hearts', 'diamonds', 'clubs', 'spades'];
  for (const suit of suits) {
    for (let r = 1; r <= 13; r++) {
      const rank = r as SolitaireRank;
      deck.push({
        id: `${suit}_${rank}`,
        suit,
        rank,
        faceUp: false,
      });
    }
  }
  return deck;
}

export function cloneBoardState(state: SolitaireBoardState): SolitaireBoardState {
  return {
    stock: state.stock.map((c) => ({ ...c })),
    waste: state.waste.map((c) => ({ ...c })),
    foundations: [
      state.foundations[0].map((c) => ({ ...c })),
      state.foundations[1].map((c) => ({ ...c })),
      state.foundations[2].map((c) => ({ ...c })),
      state.foundations[3].map((c) => ({ ...c })),
    ],
    tableau: [
      state.tableau[0].map((c) => ({ ...c })),
      state.tableau[1].map((c) => ({ ...c })),
      state.tableau[2].map((c) => ({ ...c })),
      state.tableau[3].map((c) => ({ ...c })),
      state.tableau[4].map((c) => ({ ...c })),
      state.tableau[5].map((c) => ({ ...c })),
      state.tableau[6].map((c) => ({ ...c })),
    ],
    score: state.score,
    vegasBalance: state.vegasBalance,
    moves: state.moves,
    drawsCount: state.drawsCount,
    recycleCount: state.recycleCount,
    hintsUsed: state.hintsUsed,
    undosUsed: state.undosUsed,
    awardedFlipCardIds: [...state.awardedFlipCardIds],
    awardedWasteToTableauIds: [...state.awardedWasteToTableauIds],
    awardedFoundationIds: [...state.awardedFoundationIds],
    scoredTableauTransferKeys: [...state.scoredTableauTransferKeys],
  };
}

/**
 * Deals a verified 52-card Klondike Solitaire setup:
 * Columns 0..6 receive 1..7 cards (28 total, only last card faceUp).
 * Remaining 24 cards are placed faceDown in Stock.
 */
export function dealKlondikeGame(params: {
  seed?: number;
  gameMode?: SolitaireGameMode;
}): { state: SolitaireBoardState; seed: number } {
  const seed =
    typeof params.seed === 'number' && Number.isFinite(params.seed)
      ? params.seed >>> 0
      : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 4242;

  const rng = createPrng(seed);
  const deck = createStandard52Deck();

  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }

  const tableau: SolitaireBoardState['tableau'] = [[], [], [], [], [], [], []];
  let cursor = 0;

  for (let col = 0; col < 7; col++) {
    for (let row = 0; row <= col; row++) {
      const card = { ...deck[cursor++], faceUp: row === col };
      tableau[col].push(card);
    }
  }

  // Ensure remaining 24 cards stay face-down in Stock
  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));

  const state: SolitaireBoardState = {
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    score: 0,
    vegasBalance: params.gameMode === 'vegas' ? -52 : 0,
    moves: 0,
    drawsCount: 0,
    recycleCount: 0,
    hintsUsed: 0,
    undosUsed: 0,
    awardedFlipCardIds: [],
    awardedWasteToTableauIds: [],
    awardedFoundationIds: [],
    scoredTableauTransferKeys: [],
  };

  return { state, seed };
}

export function canPlaceOnFoundation(
  card: SolitaireCard,
  foundationPile: SolitaireCard[],
  foundationIndex: 0 | 1 | 2 | 3
): boolean {
  if (!card.faceUp) return false;
  const requiredSuit = FOUNDATION_SUITS[foundationIndex];
  if (card.suit !== requiredSuit) return false;
  if (foundationPile.length === 0) {
    return card.rank === 1;
  }
  const top = foundationPile[foundationPile.length - 1];
  return top.suit === requiredSuit && card.rank === top.rank + 1;
}

export function canPlaceOnTableau(
  movingTopCard: SolitaireCard,
  targetColumn: SolitaireCard[]
): boolean {
  if (!movingTopCard.faceUp) return false;
  if (targetColumn.length === 0) {
    return movingTopCard.rank === 13; // Only Kings on empty Tableau column
  }
  const targetTop = targetColumn[targetColumn.length - 1];
  if (!targetTop.faceUp) return false;
  return (
    isRedSuit(movingTopCard.suit) !== isRedSuit(targetTop.suit) &&
    movingTopCard.rank === targetTop.rank - 1
  );
}

export function isValidTableauSequence(cards: SolitaireCard[]): boolean {
  if (cards.length === 0) return false;
  if (!cards[0].faceUp) return false;
  for (let i = 1; i < cards.length; i++) {
    const prev = cards[i - 1];
    const curr = cards[i];
    if (!curr.faceUp) return false;
    if (isRedSuit(prev.suit) === isRedSuit(curr.suit)) return false;
    if (curr.rank !== prev.rank - 1) return false;
  }
  return true;
}

export function getCardsToMove(
  state: SolitaireBoardState,
  from: SolitaireLocation
): SolitaireCard[] {
  if (from.zone === 'waste') {
    if (state.waste.length === 0) return [];
    const top = state.waste[state.waste.length - 1];
    return top.faceUp ? [top] : [];
  }
  if (from.zone === 'foundation') {
    const pile = state.foundations[from.index];
    if (!pile || pile.length === 0) return [];
    return [pile[pile.length - 1]];
  }
  if (from.zone === 'tableau') {
    const col = state.tableau[from.col];
    if (!col || from.cardIndex < 0 || from.cardIndex >= col.length) return [];
    const slice = col.slice(from.cardIndex);
    return isValidTableauSequence(slice) ? slice : [];
  }
  return [];
}

export function getMaxRecyclesAllowed(
  recycleLimit: SolitaireRecycleLimit,
  drawMode: SolitaireDrawMode,
  gameMode: SolitaireGameMode
): number | null {
  if (gameMode === 'vegas') {
    // Vegas rules: Draw 1 allows 1 pass (0 recycles), Draw 3 allows 3 passes (2 recycles)
    return drawMode === 1 ? 0 : 2;
  }
  if (recycleLimit === 'single_pass') return 0;
  if (recycleLimit === 'three_passes') return 2;
  return null;
}

export function canRecycleStock(
  state: SolitaireBoardState,
  drawMode: SolitaireDrawMode,
  recycleLimit: SolitaireRecycleLimit,
  gameMode: SolitaireGameMode
): boolean {
  if (state.stock.length > 0 || state.waste.length === 0) return false;
  const maxRecycles = getMaxRecyclesAllowed(recycleLimit, drawMode, gameMode);
  if (maxRecycles === null) return true;
  return state.recycleCount < maxRecycles;
}

/**
 * Draws 1 or 3 cards from Stock onto Waste, or recycles Waste back to Stock
 * preserving exact physical deck order when Waste is turned face-down.
 */
export function drawFromStock(
  state: SolitaireBoardState,
  drawMode: SolitaireDrawMode,
  recycleLimit: SolitaireRecycleLimit,
  gameMode: SolitaireGameMode
): { changed: boolean; nextState: SolitaireBoardState; action: 'draw' | 'recycle' | 'blocked' } {
  const next = cloneBoardState(state);

  if (next.stock.length > 0) {
    const count = Math.min(drawMode, next.stock.length);
    for (let i = 0; i < count; i++) {
      const card = next.stock.pop()!;
      card.faceUp = true;
      next.waste.push(card);
    }
    next.moves += 1;
    next.drawsCount += 1;
    return { changed: true, nextState: next, action: 'draw' };
  }

  if (!canRecycleStock(next, drawMode, recycleLimit, gameMode)) {
    return { changed: false, nextState: state, action: 'blocked' };
  }

  // Flip the Waste pile back face-down without shuffling: reverse order so first drawn comes back on top
  next.stock = next.waste
    .slice()
    .reverse()
    .map((c) => ({ ...c, faceUp: false }));
  next.waste = [];
  next.recycleCount += 1;
  next.moves += 1;

  if (gameMode !== 'vegas' && drawMode === 3 && next.recycleCount >= 3) {
    next.score = Math.max(0, next.score - 20);
  }

  return { changed: true, nextState: next, action: 'recycle' };
}

export function canMoveCards(
  state: SolitaireBoardState,
  from: SolitaireLocation,
  to: SolitaireLocation
): boolean {
  if (from.zone === 'stock' || to.zone === 'stock' || to.zone === 'waste') {
    return false;
  }
  const moving = getCardsToMove(state, from);
  if (moving.length === 0) return false;
  const topMoving = moving[0];

  if (to.zone === 'foundation') {
    if (moving.length !== 1) return false;
    if (from.zone === 'foundation' && from.index === to.index) return false;
    return canPlaceOnFoundation(
      topMoving,
      state.foundations[to.index],
      to.index
    );
  }

  if (to.zone === 'tableau') {
    if (from.zone === 'tableau' && from.col === to.col) return false;
    return canPlaceOnTableau(topMoving, state.tableau[to.col]);
  }

  return false;
}

export function moveCards(
  state: SolitaireBoardState,
  from: SolitaireLocation,
  to: SolitaireLocation,
  gameMode: SolitaireGameMode
): {
  changed: boolean;
  nextState: SolitaireBoardState;
  flippedCard: boolean;
  toFoundation: boolean;
} {
  if (!canMoveCards(state, from, to)) {
    return {
      changed: false,
      nextState: state,
      flippedCard: false,
      toFoundation: false,
    };
  }

  const next = cloneBoardState(state);
  let moving: SolitaireCard[] = [];
  let flippedCard = false;

  // Remove from source
  if (from.zone === 'waste') {
    moving = [next.waste.pop()!];
  } else if (from.zone === 'foundation') {
    moving = [next.foundations[from.index].pop()!];
  } else if (from.zone === 'tableau') {
    const col = next.tableau[from.col];
    moving = col.splice(from.cardIndex);
    if (col.length > 0 && !col[col.length - 1].faceUp) {
      const revealed = col[col.length - 1];
      revealed.faceUp = true;
      flippedCard = true;
      if (!next.awardedFlipCardIds.includes(revealed.id)) {
        next.awardedFlipCardIds.push(revealed.id);
        if (gameMode !== 'vegas') next.score += 5;
      }
    }
  }

  // Place onto destination & score anti-farming progression
  let toFoundation = false;
  if (to.zone === 'foundation') {
    toFoundation = true;
    const card = moving[0];
    next.foundations[to.index].push(card);

    if (from.zone !== 'foundation') {
      if (!next.awardedFoundationIds.includes(card.id)) {
        next.awardedFoundationIds.push(card.id);
        if (gameMode !== 'vegas') next.score += 10;
      }
      if (gameMode === 'vegas') {
        next.vegasBalance += 5;
      }
    }
  } else if (to.zone === 'tableau') {
    const topMoving = moving[0];
    const destCol = next.tableau[to.col];
    const destParentId =
      destCol.length > 0 ? destCol[destCol.length - 1].id : `empty_${to.col}`;
    destCol.push(...moving);

    if (from.zone === 'waste') {
      if (!next.awardedWasteToTableauIds.includes(topMoving.id)) {
        next.awardedWasteToTableauIds.push(topMoving.id);
        if (gameMode !== 'vegas') next.score += 5;
      }
    } else if (from.zone === 'foundation') {
      if (gameMode === 'vegas') {
        next.vegasBalance -= 5;
      } else {
        next.score = Math.max(0, next.score - 10);
      }
    } else if (from.zone === 'tableau') {
      const transferKey = `${topMoving.id}->${destParentId}`;
      if (!next.scoredTableauTransferKeys.includes(transferKey)) {
        next.scoredTableauTransferKeys.push(transferKey);
        if (gameMode !== 'vegas') next.score += 5;
      }
    }
  }

  next.moves += 1;
  return { changed: true, nextState: next, flippedCard, toFoundation };
}

export function findFoundationDestinationForCard(
  state: SolitaireBoardState,
  from: SolitaireLocation
): { zone: 'foundation'; index: 0 | 1 | 2 | 3 } | null {
  const moving = getCardsToMove(state, from);
  if (moving.length !== 1) return null;
  const card = moving[0];
  const fIdx = FOUNDATION_SUITS.indexOf(card.suit) as 0 | 1 | 2 | 3;
  if (fIdx < 0) return null;
  const target: SolitaireLocation = { zone: 'foundation', index: fIdx };
  return canMoveCards(state, from, target) ? target : null;
}

export function getFoundationProgressCount(state: SolitaireBoardState): number {
  return state.foundations.reduce((sum, pile) => sum + pile.length, 0);
}

/**
 * Strictly validates that all 4 Foundations hold 13 cards each (A..K)
 * matching each Foundation's assigned suit.
 */
export function isGameWon(state: SolitaireBoardState): boolean {
  for (let i = 0; i < 4; i++) {
    const pile = state.foundations[i];
    const suit = FOUNDATION_SUITS[i];
    if (pile.length !== 13) return false;
    for (let r = 0; r < 13; r++) {
      if (pile[r].suit !== suit || pile[r].rank !== r + 1) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Auto Complete is strictly gated: only enabled when Stock and Waste are both empty
 * and EVERY remaining card across all 7 Tableau columns is already face-up.
 */
export function canAutoComplete(state: SolitaireBoardState): boolean {
  if (isGameWon(state)) return false;
  if (state.stock.length > 0 || state.waste.length > 0) return false;
  let remaining = 0;
  for (const col of state.tableau) {
    for (const card of col) {
      if (!card.faceUp) return false;
      remaining++;
    }
  }
  return remaining > 0;
}

export function findNextAutoCompleteMove(
  state: SolitaireBoardState
): { from: SolitaireLocation; to: { zone: 'foundation'; index: 0 | 1 | 2 | 3 } } | null {
  const candidates: {
    rank: SolitaireRank;
    from: SolitaireLocation;
    to: { zone: 'foundation'; index: 0 | 1 | 2 | 3 };
  }[] = [];

  for (let col = 0; col < 7; col++) {
    const pile = state.tableau[col];
    if (pile.length === 0) continue;
    const from: SolitaireLocation = {
      zone: 'tableau',
      col,
      cardIndex: pile.length - 1,
    };
    const dest = findFoundationDestinationForCard(state, from);
    if (dest) {
      candidates.push({ rank: pile[pile.length - 1].rank, from, to: dest });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.rank - b.rank);
  return { from: candidates[0].from, to: candidates[0].to };
}

export function calculateVictoryBonus(params: {
  baseScore: number;
  elapsedSec: number;
  drawMode: SolitaireDrawMode;
  gameMode: SolitaireGameMode;
  vegasBalance: number;
}): { timeBonus: number; modeBonus: number; finalScore: number } {
  if (params.gameMode === 'vegas') {
    const finalScore = Math.max(0, (params.vegasBalance + 52) * 10);
    return { timeBonus: 0, modeBonus: 0, finalScore };
  }
  const timeBonus =
    params.elapsedSec > 0
      ? Math.max(0, Math.round(700_000 / Math.max(45, params.elapsedSec)) / 10)
      : 500;
  const roundedTimeBonus = Math.round(timeBonus);
  const modeBonus =
    (params.drawMode === 3 ? 250 : 0) +
    (params.gameMode === 'timed' || params.gameMode === 'speed' ? 150 : 0) +
    (params.gameMode === 'daily' ? 200 : 0);
  return {
    timeBonus: roundedTimeBonus,
    modeBonus,
    finalScore: params.baseScore + roundedTimeBonus + modeBonus,
  };
}

/**
 * Intelligent Hint System prioritizing:
 * 1) Revealing hidden face-down cards
 * 2) Safe / Ace-Two Foundation placements
 * 3) Productive Tableau stack moves (no empty-column King shuffling)
 * 4) Moving from Waste into play
 * 5) Drawing / Recycling Stock when needed
 */
export function findSmartHint(
  state: SolitaireBoardState,
  drawMode: SolitaireDrawMode,
  recycleLimit: SolitaireRecycleLimit,
  gameMode: SolitaireGameMode
): SolitaireHint {
  // 1. Check Waste -> Foundation (especially Aces/2s)
  if (state.waste.length > 0) {
    const wTop = state.waste[state.waste.length - 1];
    const fDest = findFoundationDestinationForCard(state, { zone: 'waste' });
    if (fDest && wTop.rank <= 2) {
      return {
        from: { zone: 'waste' },
        to: fDest,
        cardId: wTop.id,
        kind: 'foundation',
        description: `Đưa ${formatCardShort(wTop)} từ chồng bài rút lên ô ${SUIT_NAMES_VN[wTop.suit]}.`,
      };
    }
  }

  // 2. Check Tableau moves that immediately expose a face-down card (or free column)
  for (let col = 0; col < 7; col++) {
    const pile = state.tableau[col];
    const firstFaceUpIdx = pile.findIndex((c) => c.faceUp);
    if (firstFaceUpIdx < 0) continue;

    // Try top card -> Foundation if it reveals a hidden card or is Ace/2
    if (firstFaceUpIdx === pile.length - 1) {
      const top = pile[pile.length - 1];
      const fDest = findFoundationDestinationForCard(state, {
        zone: 'tableau',
        col,
        cardIndex: pile.length - 1,
      });
      if (fDest && (firstFaceUpIdx > 0 || top.rank <= 2)) {
        return {
          from: { zone: 'tableau', col, cardIndex: pile.length - 1 },
          to: fDest,
          cardId: top.id,
          kind: firstFaceUpIdx > 0 ? 'flip_reveal' : 'foundation',
          description: `Chuyển ${formatCardShort(top)} từ cột ${col + 1} lên ô ${SUIT_NAMES_VN[top.suit]}${
            firstFaceUpIdx > 0 ? ' để mở lá bài úp.' : '.'
          }`,
        };
      }
    }

    // Try moving the whole face-up sequence starting at firstFaceUpIdx
    const head = pile[firstFaceUpIdx];
    const hasHiddenBelow = firstFaceUpIdx > 0;
    for (let targetCol = 0; targetCol < 7; targetCol++) {
      if (targetCol === col) continue;
      // Avoid shuffling a King already sitting at base (index 0) to another empty column
      if (firstFaceUpIdx === 0 && head.rank === 13 && state.tableau[targetCol].length === 0) {
        continue;
      }
      if (!hasHiddenBelow && state.tableau[targetCol].length === 0 && head.rank === 13) {
        continue;
      }
      if (
        hasHiddenBelow &&
        canMoveCards(
          state,
          { zone: 'tableau', col, cardIndex: firstFaceUpIdx },
          { zone: 'tableau', col: targetCol, cardIndex: 0 }
        )
      ) {
        return {
          from: { zone: 'tableau', col, cardIndex: firstFaceUpIdx },
          to: { zone: 'tableau', col: targetCol, cardIndex: 0 },
          cardId: head.id,
          kind: state.tableau[targetCol].length === 0 ? 'free_column' : 'flip_reveal',
          description: `Chuyển ${formatCardShort(head)} (cột ${col + 1}) sang cột ${
            targetCol + 1
          } để lật lá bài úp bên dưới.`,
        };
      }
    }
  }

  // 3. Any valid Foundation move from Tableau or Waste
  for (let col = 0; col < 7; col++) {
    const pile = state.tableau[col];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    const fDest = findFoundationDestinationForCard(state, {
      zone: 'tableau',
      col,
      cardIndex: pile.length - 1,
    });
    if (fDest) {
      return {
        from: { zone: 'tableau', col, cardIndex: pile.length - 1 },
        to: fDest,
        cardId: top.id,
        kind: 'foundation',
        description: `Đưa ${formatCardShort(top)} từ cột ${col + 1} lên ô ${SUIT_NAMES_VN[top.suit]}.`,
      };
    }
  }

  if (state.waste.length > 0) {
    const wTop = state.waste[state.waste.length - 1];
    const fDest = findFoundationDestinationForCard(state, { zone: 'waste' });
    if (fDest) {
      return {
        from: { zone: 'waste' },
        to: fDest,
        cardId: wTop.id,
        kind: 'foundation',
        description: `Đưa ${formatCardShort(wTop)} từ chồng bài rút lên ô ${SUIT_NAMES_VN[wTop.suit]}.`,
      };
    }

    for (let targetCol = 0; targetCol < 7; targetCol++) {
      if (
        canMoveCards(
          state,
          { zone: 'waste' },
          { zone: 'tableau', col: targetCol, cardIndex: 0 }
        )
      ) {
        return {
          from: { zone: 'waste' },
          to: { zone: 'tableau', col: targetCol, cardIndex: 0 },
          cardId: wTop.id,
          kind: wTop.rank === 13 ? 'free_column' : 'tableau',
          description: `Đặt ${formatCardShort(wTop)} từ bài rút xuống cột ${targetCol + 1}.`,
        };
      }
    }
  }

  // 4. Productive Tableau move clearing an entire column (when a King is ready in Waste or another hidden stack)
  for (let col = 0; col < 7; col++) {
    const pile = state.tableau[col];
    if (pile.length === 0 || !pile[0].faceUp) continue;
    const head = pile[0];
    for (let targetCol = 0; targetCol < 7; targetCol++) {
      if (targetCol === col) continue;
      if (head.rank === 13 && state.tableau[targetCol].length === 0) continue;
      if (
        state.tableau[targetCol].length > 0 &&
        canMoveCards(
          state,
          { zone: 'tableau', col, cardIndex: 0 },
          { zone: 'tableau', col: targetCol, cardIndex: 0 }
        )
      ) {
        return {
          from: { zone: 'tableau', col, cardIndex: 0 },
          to: { zone: 'tableau', col: targetCol, cardIndex: 0 },
          cardId: head.id,
          kind: 'free_column',
          description: `Dời ${formatCardShort(head)} sang cột ${targetCol + 1} để giải phóng cột ${
            col + 1
          } trống.`,
        };
      }
    }
  }

  // 5. Stock draw / recycle suggestion
  if (state.stock.length > 0) {
    return {
      from: { zone: 'stock' },
      to: { zone: 'waste' },
      cardId: state.stock[state.stock.length - 1].id,
      kind: 'draw_stock',
      description: 'Hiện chưa có nước ghép tốt trên bàn. Hãy rút thêm bài từ chồng Stock.',
    };
  }

  if (canRecycleStock(state, drawMode, recycleLimit, gameMode)) {
    return {
      from: { zone: 'stock' },
      to: { zone: 'stock' },
      cardId: 'stock_recycle',
      kind: 'recycle_stock',
      description: 'Chồng Stock đã hết — nhấn vào ô Stock để lật lại bài đã rút.',
    };
  }

  return {
    from: { zone: 'stock' },
    to: { zone: 'stock' },
    cardId: '',
    kind: 'none',
    description: 'Không còn nước đi khả dụng. Bạn có thể Hoàn tác hoặc bắt đầu ván mới.',
  };
}

/**
 * Verifies exact 52 unique cards invariant across all piles (no duplicates, no missing cards).
 */
export function verifyDeckIntegrity(state: SolitaireBoardState): {
  valid: boolean;
  totalCards: number;
  uniqueCount: number;
} {
  const seen = new Set<string>();
  let totalCards = 0;
  const collect = (cards: SolitaireCard[]) => {
    for (const c of cards) {
      totalCards++;
      seen.add(c.id);
    }
  };
  collect(state.stock);
  collect(state.waste);
  state.foundations.forEach(collect);
  state.tableau.forEach(collect);
  return {
    valid: totalCards === 52 && seen.size === 52,
    totalCards,
    uniqueCount: seen.size,
  };
}
