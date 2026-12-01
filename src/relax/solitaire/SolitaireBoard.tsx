import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Play, RotateCw } from 'lucide-react';
import {
  canMoveCards,
  canRecycleStock,
  FOUNDATION_SUITS,
  getCardsToMove,
} from './SolitaireEngine';
import { PlayingCardSvg, SuitSvg } from './SolitaireCards';
import { getSolitaireTableTheme } from './SolitaireThemes';
import type {
  SolitaireBoardState,
  SolitaireCard,
  SolitaireCardBack,
  SolitaireCardFaceStyle,
  SolitaireDrawMode,
  SolitaireGameMode,
  SolitaireHint,
  SolitaireLocation,
  SolitaireRecycleLimit,
  SolitaireShadowIntensity,
  SolitaireTableTheme,
} from './SolitaireTypes';

interface SolitaireBoardProps {
  board: SolitaireBoardState;
  drawMode: SolitaireDrawMode;
  recycleLimit: SolitaireRecycleLimit;
  gameMode: SolitaireGameMode;
  tableTheme: SolitaireTableTheme;
  cardBack: SolitaireCardBack;
  cardFaceStyle: SolitaireCardFaceStyle;
  cardShadowIntensity: SolitaireShadowIntensity;
  cardEffectsEnabled: boolean;
  highlightValidTargets: boolean;
  doubleClickAutoMove: boolean;
  animationsEnabled: boolean;
  selectedLocation: SolitaireLocation | null;
  activeHint: SolitaireHint | null;
  isPaused: boolean;
  isDisabled: boolean;
  onResume: () => void;
  onDrawStock: () => void;
  onSelectLocation: (loc: SolitaireLocation | null) => void;
  onMoveCards: (from: SolitaireLocation, to: SolitaireLocation) => boolean;
  onDoubleClickCard: (loc: SolitaireLocation) => void;
  onInvalidDrop: () => void;
}

interface DragSession {
  from: SolitaireLocation;
  cards: SolitaireCard[];
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  offsetX: number;
  offsetY: number;
  cardWidth: number;
  cardHeight: number;
  active: boolean;
}

function isSameLocation(a: SolitaireLocation | null, b: SolitaireLocation | null): boolean {
  if (!a || !b) return false;
  if (a.zone !== b.zone) return false;
  if (a.zone === 'waste' || a.zone === 'stock') return true;
  if (a.zone === 'foundation' && b.zone === 'foundation') {
    return a.index === b.index;
  }
  if (a.zone === 'tableau' && b.zone === 'tableau') {
    return a.col === b.col && a.cardIndex === b.cardIndex;
  }
  return false;
}

function collectFaceUpIds(state: SolitaireBoardState): Set<string> {
  const set = new Set<string>();
  for (const c of state.waste) {
    if (c.faceUp) set.add(c.id);
  }
  for (const col of state.tableau) {
    for (const c of col) {
      if (c.faceUp) set.add(c.id);
    }
  }
  return set;
}

function collectZoneKeys(state: SolitaireBoardState): Map<string, string> {
  const map = new Map<string, string>();
  state.foundations.forEach((pile, idx) => {
    pile.forEach((c) => map.set(c.id, `f:${idx}`));
  });
  state.tableau.forEach((pile, idx) => {
    pile.forEach((c) => map.set(c.id, `t:${idx}`));
  });
  return map;
}

export const SolitaireBoard: React.FC<SolitaireBoardProps> = ({
  board,
  drawMode,
  recycleLimit,
  gameMode,
  tableTheme,
  cardBack,
  cardFaceStyle,
  cardShadowIntensity,
  cardEffectsEnabled,
  highlightValidTargets,
  doubleClickAutoMove,
  animationsEnabled,
  selectedLocation,
  activeHint,
  isPaused,
  isDisabled,
  onResume,
  onDrawStock,
  onSelectLocation,
  onMoveCards,
  onDoubleClickCard,
  onInvalidDrop,
}) => {
  const theme = useMemo(() => getSolitaireTableTheme(tableTheme), [tableTheme]);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const [slotWidth, setSlotWidth] = useState<number>(84);
  const [drag, setDrag] = useState<DragSession | null>(null);
  const [hoveredDrop, setHoveredDrop] = useState<SolitaireLocation | null>(null);
  const [shakeZoneKey, setShakeZoneKey] = useState<string | null>(null);
  const [recentFlippedIds, setRecentFlippedIds] = useState<Set<string>>(() => new Set());
  const [recentPlacedIds, setRecentPlacedIds] = useState<Set<string>>(() => new Set());

  const prevFaceUpRef = useRef<Set<string>>(collectFaceUpIds(board));
  const prevZoneMapRef = useRef<Map<string, string>>(collectZoneKeys(board));
  const lastTapRef = useRef<{ key: string; time: number } | null>(null);
  const dropZoneRefs = useRef<Map<string, HTMLElement>>(new Map());

  const registerDropRef = useCallback(
    (key: string) => (el: HTMLElement | null) => {
      if (el) dropZoneRefs.current.set(key, el);
      else dropZoneRefs.current.delete(key);
    },
    []
  );

  // Detect newly revealed face-up cards (3D flip) & newly placed cards (settle animation)
  useEffect(() => {
    const currFaceUp = collectFaceUpIds(board);
    const currZones = collectZoneKeys(board);

    const flipped = new Set<string>();
    for (const id of currFaceUp) {
      if (!prevFaceUpRef.current.has(id)) {
        flipped.add(id);
      }
    }

    const placed = new Set<string>();
    for (const [id, zone] of currZones.entries()) {
      const prevZone = prevZoneMapRef.current.get(id);
      if (prevZone !== zone && !flipped.has(id)) {
        placed.add(id);
      }
    }

    prevFaceUpRef.current = currFaceUp;
    prevZoneMapRef.current = currZones;

    if (!animationsEnabled || !cardEffectsEnabled) return;

    let flipTimer: number | undefined;
    let placeTimer: number | undefined;

    if (flipped.size > 0) {
      setRecentFlippedIds(flipped);
      flipTimer = window.setTimeout(() => setRecentFlippedIds(new Set()), 330);
    }
    if (placed.size > 0 && placed.size <= 13) {
      setRecentPlacedIds(placed);
      placeTimer = window.setTimeout(() => setRecentPlacedIds(new Set()), 220);
    }

    return () => {
      if (flipTimer) window.clearTimeout(flipTimer);
      if (placeTimer) window.clearTimeout(placeTimer);
    };
  }, [board, animationsEnabled, cardEffectsEnabled]);

  // Measure column width responsively while keeping crisp 5:7 aspect ratio
  useEffect(() => {
    const el = boardWrapRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const gap = w < 640 ? 6 : 12;
      const colW = Math.max(42, Math.floor((w - gap * 6) / 7));
      setSlotWidth(Math.min(116, colW));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cardHeight = Math.round(slotWidth * 1.4);
  const isCompactMobile = slotWidth < 60;

  const activeSource = drag?.active ? drag.from : selectedLocation;

  const validTargets = useMemo(() => {
    const set = new Set<string>();
    if (!highlightValidTargets || !activeSource) return set;

    for (let i = 0; i < 4; i++) {
      const target: SolitaireLocation = {
        zone: 'foundation',
        index: i as 0 | 1 | 2 | 3,
      };
      if (canMoveCards(board, activeSource, target)) {
        set.add(`foundation:${i}`);
      }
    }
    for (let col = 0; col < 7; col++) {
      const target: SolitaireLocation = { zone: 'tableau', col, cardIndex: 0 };
      if (canMoveCards(board, activeSource, target)) {
        set.add(`tableau:${col}`);
      }
    }
    return set;
  }, [board, activeSource, highlightValidTargets]);

  const findDropTargetAtPoint = useCallback(
    (clientX: number, clientY: number, from: SolitaireLocation): SolitaireLocation | null => {
      let bestTarget: SolitaireLocation | null = null;
      let bestDist = Infinity;

      for (const [key, el] of dropZoneRefs.current.entries()) {
        const rect = el.getBoundingClientRect();
        const pad = 12;
        if (
          clientX >= rect.left - pad &&
          clientX <= rect.right + pad &&
          clientY >= rect.top - pad &&
          clientY <= rect.bottom + pad
        ) {
          const [zone, idxStr] = key.split(':');
          const idx = Number(idxStr);
          const candidate: SolitaireLocation =
            zone === 'foundation'
              ? { zone: 'foundation', index: idx as 0 | 1 | 2 | 3 }
              : { zone: 'tableau', col: idx, cardIndex: 0 };

          if (canMoveCards(board, from, candidate)) {
            const cx = (rect.left + rect.right) / 2;
            const cy = (rect.top + rect.bottom) / 2;
            const dist = Math.hypot(clientX - cx, clientY - cy);
            if (dist < bestDist) {
              bestDist = dist;
              bestTarget = candidate;
            }
          }
        }
      }
      return bestTarget;
    },
    [board]
  );

  const handleTapLocation = useCallback(
    (loc: SolitaireLocation, tapKey: string) => {
      if (isDisabled || isPaused) return;
      const now = Date.now();
      const last = lastTapRef.current;

      if (doubleClickAutoMove && last && last.key === tapKey && now - last.time < 320) {
        lastTapRef.current = null;
        onDoubleClickCard(loc);
        return;
      }
      lastTapRef.current = { key: tapKey, time: now };

      if (selectedLocation) {
        if (isSameLocation(selectedLocation, loc)) {
          onSelectLocation(null);
          return;
        }
        const dest: SolitaireLocation =
          loc.zone === 'tableau'
            ? { zone: 'tableau', col: loc.col, cardIndex: 0 }
            : loc.zone === 'foundation'
            ? { zone: 'foundation', index: loc.index }
            : loc;

        if (
          (dest.zone === 'tableau' || dest.zone === 'foundation') &&
          canMoveCards(board, selectedLocation, dest)
        ) {
          onMoveCards(selectedLocation, dest);
          return;
        }
      }

      const movable = getCardsToMove(board, loc);
      if (movable.length > 0) {
        onSelectLocation(loc);
      } else {
        onSelectLocation(null);
      }
    },
    [
      isDisabled,
      isPaused,
      doubleClickAutoMove,
      onDoubleClickCard,
      selectedLocation,
      onSelectLocation,
      board,
      onMoveCards,
    ]
  );

  useEffect(() => {
    if (!drag) return;

    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const becameActive = drag.active || Math.hypot(dx, dy) >= 6;
      setDrag((prev) =>
        prev
          ? {
              ...prev,
              curX: e.clientX,
              curY: e.clientY,
              active: becameActive,
            }
          : null
      );
      if (becameActive) {
        const hit = findDropTargetAtPoint(e.clientX, e.clientY, drag.from);
        setHoveredDrop(hit);
      }
    };

    const onUp = (e: PointerEvent) => {
      const wasActive =
        drag.active || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) >= 6;
      if (wasActive) {
        const target = findDropTargetAtPoint(e.clientX, e.clientY, drag.from);
        if (target) {
          onMoveCards(drag.from, target);
        } else {
          onInvalidDrop();
          const key =
            drag.from.zone === 'tableau'
              ? `tableau:${drag.from.col}`
              : drag.from.zone === 'foundation'
              ? `foundation:${drag.from.index}`
              : 'waste';
          setShakeZoneKey(key);
          setTimeout(() => setShakeZoneKey(null), 260);
        }
      } else {
        const tapKey =
          drag.from.zone === 'tableau'
            ? `tab_${drag.from.col}_${drag.from.cardIndex}`
            : drag.from.zone === 'foundation'
            ? `fnd_${drag.from.index}`
            : 'waste';
        handleTapLocation(drag.from, tapKey);
      }
      setDrag(null);
      setHoveredDrop(null);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag, findDropTargetAtPoint, onMoveCards, onInvalidDrop, handleTapLocation]);

  const startCardPointer = (
    e: React.PointerEvent<HTMLElement>,
    from: SolitaireLocation
  ) => {
    if (isDisabled || isPaused) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const moving = getCardsToMove(board, from);
    if (moving.length === 0) return;

    const rect = e.currentTarget.getBoundingClientRect();
    setDrag({
      from,
      cards: moving,
      startX: e.clientX,
      startY: e.clientY,
      curX: e.clientX,
      curY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      cardWidth: rect.width || slotWidth,
      cardHeight: Math.round((rect.width || slotWidth) * 1.4),
      active: false,
    });
  };

  const canRecycle = canRecycleStock(board, drawMode, recycleLimit, gameMode);
  const wasteVisibleCount = drawMode === 3 ? 3 : 1;
  const visibleWaste = board.waste.slice(-wasteVisibleCount);
  const wasteSpreadPx = isCompactMobile ? 14 : 24;

  const isCardDragged = (loc: SolitaireLocation): boolean => {
    if (!drag || !drag.active) return false;
    if (drag.from.zone === 'waste' && loc.zone === 'waste') return true;
    if (
      drag.from.zone === 'foundation' &&
      loc.zone === 'foundation' &&
      drag.from.index === loc.index
    ) {
      return true;
    }
    if (
      drag.from.zone === 'tableau' &&
      loc.zone === 'tableau' &&
      drag.from.col === loc.col &&
      loc.cardIndex >= drag.from.cardIndex
    ) {
      return true;
    }
    return false;
  };

  const isHintCard = (cardId: string): boolean =>
    Boolean(activeHint && activeHint.cardId === cardId);

  const isHintTarget = (
    zone: 'foundation' | 'tableau' | 'stock',
    index?: number
  ): boolean => {
    if (!activeHint || activeHint.kind === 'none') return false;
    if (zone === 'stock') {
      return activeHint.kind === 'draw_stock' || activeHint.kind === 'recycle_stock';
    }
    if (zone === 'foundation' && activeHint.to.zone === 'foundation') {
      return activeHint.to.index === index;
    }
    if (zone === 'tableau' && activeHint.to.zone === 'tableau') {
      return activeHint.to.col === index;
    }
    return false;
  };

  // Expose exact top-left Rank + Suit strip on stacked face-up Tableau cards
  const getTableauOffsets = (colCards: SolitaireCard[]): number[] => {
    const faceDownOffset = isCompactMobile ? 8 : 13;
    const faceUpBaseOffset = isCompactMobile ? 21 : 31;
    const faceUpCount = colCards.filter((c) => c.faceUp).length;
    const faceUpOffset =
      faceUpCount > 9
        ? Math.max(isCompactMobile ? 17 : 25, faceUpBaseOffset - (faceUpCount - 9))
        : faceUpBaseOffset;

    const offsets: number[] = [];
    let y = 0;
    for (let i = 0; i < colCards.length; i++) {
      offsets.push(y);
      y += colCards[i].faceUp ? faceUpOffset : faceDownOffset;
    }
    return offsets;
  };

  const maxTableauHeight = useMemo(() => {
    let maxH = cardHeight + 36;
    for (let col = 0; col < 7; col++) {
      const pile = board.tableau[col];
      if (pile.length === 0) continue;
      const offs = getTableauOffsets(pile);
      const colH = offs[pile.length - 1] + cardHeight + 20;
      if (colH > maxH) maxH = colH;
    }
    return Math.max(maxH, isCompactMobile ? 290 : 410);
  }, [board.tableau, cardHeight, isCompactMobile]);

  return (
    <div
      className={`relative rounded-2xl border ${theme.borderClass} shadow-xl overflow-hidden select-none`}
      style={{ background: theme.tableGradientStyle }}
    >
      {/* Ultra-fine felt baize weave texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.65) 0.7px, transparent 0.7px)',
          backgroundSize: '10px 10px',
        }}
        aria-hidden="true"
      />

      <div ref={boardWrapRef} className="relative z-10 p-2.5 sm:p-5 space-y-4 sm:space-y-6">
        {/* TOP ROW: Stock (0), Waste (1), Spacer (2), Foundations (3..6) */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-3 items-start">
          {/* STOCK PILE */}
          <div className="relative flex justify-center">
            <button
              type="button"
              onClick={() => {
                if (!isDisabled && !isPaused) onDrawStock();
              }}
              aria-label={
                board.stock.length > 0
                  ? `Rút bài từ Stock (còn ${board.stock.length} lá)`
                  : canRecycle
                  ? 'Lật lại chồng bài rút'
                  : 'Hết lượt lật bài Stock'
              }
              style={{ width: slotWidth, height: cardHeight }}
              className={`relative rounded-[8px] transition-transform active:scale-95 cursor-pointer ${
                isHintTarget('stock')
                  ? 'ring-2 ring-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.65)]'
                  : ''
              }`}
            >
              {board.stock.length > 0 ? (
                <>
                  {/* Subtle layered deck thickness cue underneath */}
                  {board.stock.length > 8 && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 translate-x-[2px] translate-y-[2px] rounded-[8px] bg-slate-200/85 border border-slate-400/50"
                    />
                  )}
                  <PlayingCardSvg
                    suit="spades"
                    rank={1}
                    faceUp={false}
                    cardBack={cardBack}
                    cardFaceStyle={cardFaceStyle}
                    shadowIntensity={cardShadowIntensity}
                    cardEffectsEnabled={cardEffectsEnabled}
                    hinted={isHintTarget('stock')}
                  />
                  <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-950/90 text-[10px] font-mono font-extrabold tabular-nums text-amber-300 border border-amber-400/40 shadow-xs">
                    {board.stock.length}
                  </span>
                </>
              ) : (
                <div
                  className={`w-full h-full rounded-[8px] border-2 border-dashed flex flex-col items-center justify-center gap-1 ${theme.emptySlotClass}`}
                >
                  {canRecycle ? (
                    <>
                      <RotateCw className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-100/80" />
                      {!isCompactMobile && (
                        <span className="text-[10px] font-bold text-emerald-100/75">
                          Lật lại
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300/45" />
                      {!isCompactMobile && (
                        <span className="text-[10px] font-bold text-slate-300/45">
                          Hết lượt
                        </span>
                      )}
                    </>
                  )}
                </div>
              )}
            </button>
          </div>

          {/* WASTE PILE */}
          <div className="relative flex justify-center">
            <div
              style={{ width: slotWidth, height: cardHeight }}
              className={`relative ${
                shakeZoneKey === 'waste' ? 'animate-pulse' : ''
              }`}
            >
              {visibleWaste.length === 0 ? (
                <div
                  className={`w-full h-full rounded-[8px] border border-dashed ${theme.emptySlotClass}`}
                />
              ) : (
                visibleWaste.map((card, idx) => {
                  const isTop = idx === visibleWaste.length - 1;
                  const shiftX = drawMode === 3 ? idx * wasteSpreadPx : 0;
                  const loc: SolitaireLocation = { zone: 'waste' };
                  const dragged = isTop && isCardDragged(loc);
                  const selected = isTop && isSameLocation(selectedLocation, loc);

                  return (
                    <div
                      key={card.id}
                      onPointerDown={
                        isTop ? (e) => startCardPointer(e, loc) : undefined
                      }
                      style={{
                        width: slotWidth,
                        height: cardHeight,
                        transform: `translateX(${shiftX}px)`,
                        zIndex: 10 + idx,
                        touchAction: isTop ? 'none' : 'auto',
                      }}
                      className={`absolute top-0 left-0 ${
                        isTop ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
                      } ${
                        animationsEnabled ? 'transition-transform duration-150' : ''
                      } ${dragged ? 'opacity-25' : 'opacity-100'}`}
                    >
                      <PlayingCardSvg
                        suit={card.suit}
                        rank={card.rank}
                        faceUp={true}
                        cardBack={cardBack}
                        cardFaceStyle={cardFaceStyle}
                        shadowIntensity={cardShadowIntensity}
                        cardEffectsEnabled={cardEffectsEnabled}
                        interactive={isTop && !isDisabled && !isPaused}
                        justFlipped={isTop && recentFlippedIds.has(card.id)}
                        selected={selected}
                        hinted={isTop && isHintCard(card.id)}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* SPACER COLUMN */}
          <div aria-hidden="true" />

          {/* 4 FOUNDATION SLOTS */}
          {FOUNDATION_SUITS.map((suit, idx) => {
            const fIdx = idx as 0 | 1 | 2 | 3;
            const pile = board.foundations[fIdx];
            const topCard = pile.length > 0 ? pile[pile.length - 1] : null;
            const loc: SolitaireLocation = { zone: 'foundation', index: fIdx };
            const isValidDrop = validTargets.has(`foundation:${fIdx}`);
            const isHovered =
              hoveredDrop?.zone === 'foundation' && hoveredDrop.index === fIdx;
            const isHintDest = isHintTarget('foundation', fIdx);
            const dragged = topCard ? isCardDragged(loc) : false;
            const underCard =
              dragged && pile.length > 1 ? pile[pile.length - 2] : null;
            const displayCard = dragged ? underCard : topCard;

            return (
              <div key={suit} className="flex justify-center">
                <div
                  ref={registerDropRef(`foundation:${fIdx}`)}
                  onClick={() => {
                    if (isDisabled || isPaused) return;
                    if (selectedLocation) {
                      if (canMoveCards(board, selectedLocation, loc)) {
                        onMoveCards(selectedLocation, loc);
                        return;
                      }
                    }
                    if (topCard && !drag?.active) {
                      handleTapLocation(loc, `fnd_${fIdx}`);
                    }
                  }}
                  style={{ width: slotWidth, height: cardHeight }}
                  className={`relative rounded-[8px] transition-all ${
                    isHovered
                      ? 'ring-2 ring-amber-300 scale-[1.03]'
                      : isHintDest
                      ? 'ring-2 ring-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.65)]'
                      : isValidDrop
                      ? 'ring-2 ring-emerald-300/85 bg-emerald-400/10'
                      : ''
                  }`}
                >
                  {displayCard ? (
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        startCardPointer(e, loc);
                      }}
                      style={{ touchAction: 'none' }}
                      className="w-full h-full cursor-grab active:cursor-grabbing"
                    >
                      <PlayingCardSvg
                        suit={displayCard.suit}
                        rank={displayCard.rank}
                        faceUp={true}
                        cardBack={cardBack}
                        cardFaceStyle={cardFaceStyle}
                        shadowIntensity={cardShadowIntensity}
                        cardEffectsEnabled={cardEffectsEnabled}
                        interactive={!isDisabled && !isPaused}
                        justPlaced={recentPlacedIds.has(displayCard.id)}
                        selected={isSameLocation(selectedLocation, loc)}
                        hinted={isHintCard(displayCard.id)}
                      />
                    </div>
                  ) : (
                    <div
                      className={`w-full h-full rounded-[8px] border-2 border-dashed flex flex-col items-center justify-center ${theme.emptySlotClass}`}
                    >
                      <SuitSvg
                        suit={suit}
                        color="rgba(255,255,255,0.28)"
                        className="w-6 h-6 sm:w-8 sm:h-8"
                      />
                      {!isCompactMobile && (
                        <span className="mt-1 text-[10px] font-bold text-white/35">
                          A → K
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* BOTTOM ROW: 7 TABLEAU COLUMNS */}
        <div
          className="grid grid-cols-7 gap-1.5 sm:gap-3 items-start"
          style={{ minHeight: maxTableauHeight }}
        >
          {board.tableau.map((pile, colIdx) => {
            const offsets = getTableauOffsets(pile);
            const colLoc: SolitaireLocation = {
              zone: 'tableau',
              col: colIdx,
              cardIndex: 0,
            };
            const isValidColTarget = validTargets.has(`tableau:${colIdx}`);
            const isHoveredCol =
              hoveredDrop?.zone === 'tableau' && hoveredDrop.col === colIdx;
            const isHintDest = isHintTarget('tableau', colIdx);
            const colTotalHeight =
              pile.length > 0
                ? offsets[pile.length - 1] + cardHeight
                : cardHeight;

            return (
              <div
                key={colIdx}
                ref={registerDropRef(`tableau:${colIdx}`)}
                onClick={() => {
                  if (isDisabled || isPaused) return;
                  if (pile.length === 0 && selectedLocation) {
                    if (canMoveCards(board, selectedLocation, colLoc)) {
                      onMoveCards(selectedLocation, colLoc);
                    } else {
                      onSelectLocation(null);
                    }
                  }
                }}
                className="relative flex justify-center"
                style={{ minHeight: Math.max(cardHeight, colTotalHeight) }}
              >
                <div
                  style={{
                    width: slotWidth,
                    height: Math.max(cardHeight, colTotalHeight),
                  }}
                  className={`relative rounded-[8px] ${
                    shakeZoneKey === `tableau:${colIdx}` ? 'animate-pulse' : ''
                  }`}
                >
                  {/* Empty column slot outline */}
                  <div
                    style={{ width: slotWidth, height: cardHeight }}
                    className={`rounded-[8px] border-2 border-dashed flex items-center justify-center transition-all ${
                      theme.emptySlotClass
                    } ${
                      isHoveredCol && pile.length === 0
                        ? 'ring-2 ring-amber-300 bg-amber-300/15'
                        : isHintDest && pile.length === 0
                        ? 'ring-2 ring-sky-400'
                        : isValidColTarget && pile.length === 0
                        ? 'ring-2 ring-emerald-300/85 bg-emerald-400/10'
                        : ''
                    }`}
                  >
                    {pile.length === 0 && (
                      <span className="text-sm sm:text-base font-extrabold text-white/25 font-serif">
                        K
                      </span>
                    )}
                  </div>

                  {/* Stacked Tableau Cards */}
                  {pile.map((card, cardIdx) => {
                    const cardLoc: SolitaireLocation = {
                      zone: 'tableau',
                      col: colIdx,
                      cardIndex: cardIdx,
                    };
                    const dragged = isCardDragged(cardLoc);
                    const isSelectedCard =
                      selectedLocation?.zone === 'tableau' &&
                      selectedLocation.col === colIdx &&
                      cardIdx >= selectedLocation.cardIndex;
                    const isTopOfColumn = cardIdx === pile.length - 1;
                    const showDropRingOnTop =
                      isTopOfColumn &&
                      (isHoveredCol || isValidColTarget || isHintDest);

                    return (
                      <div
                        key={card.id}
                        onPointerDown={
                          card.faceUp
                            ? (e) => {
                                e.stopPropagation();
                                startCardPointer(e, cardLoc);
                              }
                            : undefined
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!card.faceUp) return;
                          if (!drag?.active) {
                            handleTapLocation(cardLoc, `tab_${colIdx}_${cardIdx}`);
                          }
                        }}
                        style={{
                          width: slotWidth,
                          height: cardHeight,
                          top: offsets[cardIdx],
                          zIndex: 10 + cardIdx,
                          touchAction: card.faceUp ? 'none' : 'auto',
                        }}
                        className={`absolute left-0 rounded-[8px] ${
                          card.faceUp
                            ? 'cursor-grab active:cursor-grabbing'
                            : 'cursor-default'
                        } ${
                          animationsEnabled ? 'transition-all duration-150' : ''
                        } ${dragged ? 'opacity-25' : 'opacity-100'} ${
                          showDropRingOnTop
                            ? isHoveredCol
                              ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.55)]'
                              : isHintDest
                              ? 'ring-2 ring-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.55)]'
                              : 'ring-2 ring-emerald-300/80'
                            : ''
                        }`}
                      >
                        <PlayingCardSvg
                          suit={card.suit}
                          rank={card.rank}
                          faceUp={card.faceUp}
                          cardBack={cardBack}
                          cardFaceStyle={cardFaceStyle}
                          shadowIntensity={cardShadowIntensity}
                          cardEffectsEnabled={cardEffectsEnabled}
                          interactive={card.faceUp && !isDisabled && !isPaused}
                          justFlipped={card.faceUp && recentFlippedIds.has(card.id)}
                          justPlaced={card.faceUp && recentPlacedIds.has(card.id)}
                          selected={isSelectedCard}
                          hinted={isHintCard(card.id)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* FLOATING DRAG STACK LAYER */}
      {drag && drag.active && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: drag.curX - drag.offsetX,
            top: drag.curY - drag.offsetY,
            width: drag.cardWidth,
          }}
        >
          {drag.cards.map((card, idx) => (
            <div
              key={card.id}
              style={{
                position: 'absolute',
                top: idx * (isCompactMobile ? 21 : 30),
                left: 0,
                width: drag.cardWidth,
                height: drag.cardHeight,
              }}
              className="drop-shadow-[0_18px_28px_rgba(0,0,0,0.6)]"
            >
              <PlayingCardSvg
                suit={card.suit}
                rank={card.rank}
                faceUp={true}
                cardBack={cardBack}
                cardFaceStyle={cardFaceStyle}
                shadowIntensity={cardShadowIntensity}
                cardEffectsEnabled={false}
                selected
              />
            </div>
          ))}
        </div>
      )}

      {/* PAUSE PRIVACY CURTAIN */}
      {isPaused && (
        <div className="absolute inset-0 z-40 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-sm space-y-4">
            <div className="text-xs font-extrabold uppercase tracking-widest text-amber-300">
              Ván bài đang tạm dừng
            </div>
            <h3 className="text-2xl font-extrabold text-white">
              Đồng hồ &amp; bàn bài đã được bảo lưu
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Tiến trình hiện tại đã được lưu tự động. Nhấn Tiếp tục để quay lại đúng trạng thái đang xếp.
            </p>
            <button
              type="button"
              onClick={onResume}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm shadow-lg transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Tiếp tục chơi</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
