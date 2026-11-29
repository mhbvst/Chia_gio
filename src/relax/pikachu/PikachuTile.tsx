import React from 'react';
import { PikachuSpriteDef } from './GameAssets';
import { TileMovementDelta } from './GameEngine';

interface PikachuTileProps {
  sprite: PikachuSpriteDef | undefined;
  isVoidCell?: boolean;
  isSelected: boolean;
  isHinted: boolean;
  isMatchedFlash: boolean;
  isMismatchShake: boolean;
  moveAnimClass?: string;
  moveDelta?: TileMovementDelta;
  moveSeqParity?: number;
  basicMode: boolean;
  disabled: boolean;
  onSelect: () => void;
}

export const PikachuTile: React.FC<PikachuTileProps> = React.memo(
  ({
    sprite,
    isVoidCell = false,
    isSelected,
    isHinted,
    isMatchedFlash,
    isMismatchShake,
    moveAnimClass = '',
    moveDelta,
    moveSeqParity = 0,
    basicMode,
    disabled,
    onSelect,
  }) => {
    if (!sprite) {
      if (isVoidCell) {
        return (
          <div
            className="aspect-square sm:aspect-[11/12] w-full rounded-[4px] bg-[#04121C]/45 border border-cyan-400/[0.06] pointer-events-none select-none"
            aria-hidden="true"
          />
        );
      }
      return (
        <div
          className="aspect-square sm:aspect-[11/12] w-full pointer-events-none select-none"
          aria-hidden="true"
        />
      );
    }

    const baseBg = isMatchedFlash
      ? 'bg-[#FEF9C3] border-[#F59E0B] ring-2 ring-[#FACC15] shadow-[0_0_12px_rgba(250,204,21,0.55)]'
      : isMismatchShake
      ? 'bg-[#FEE2E2] border-[#DC2626] ring-2 ring-[#F87171] shadow-[0_2px_0_#991B1B]'
      : isSelected
      ? 'bg-gradient-to-b from-[#FFF9DC] to-[#FCECC0] border-[#D97706] ring-2 ring-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.48),inset_1.5px_1.5px_0_rgba(255,255,255,0.95)]'
      : isHinted
      ? 'bg-gradient-to-b from-[#E6F4FE] to-[#CEE9FC] border-[#0284C7] ring-2 ring-[#38BDF8] shadow-[0_0_10px_rgba(56,189,248,0.42),inset_1.5px_1.5px_0_rgba(255,255,255,0.95)]'
      : 'bg-gradient-to-b from-[#FDF0E1] to-[#F7D7BA] border-[#AD7752] shadow-[0_2px_0_#8A583B,0_3px_5px_rgba(4,14,24,0.38),inset_1.5px_1.5px_0_rgba(255,255,255,0.94),inset_-1.5px_-1.5px_0_rgba(176,120,82,0.32)] hover:from-[#FFF6EB] hover:to-[#FBE2CA] hover:border-[#C78D64] active:translate-y-[1px] active:shadow-[0_1px_0_#8A583B,0_1px_2px_rgba(4,14,24,0.32),inset_1px_1px_0_rgba(255,255,255,0.88)]';

    const hasGlide = Boolean(!basicMode && moveDelta && (moveDelta.dr !== 0 || moveDelta.dc !== 0));
    const glideClass = hasGlide
      ? moveSeqParity % 2 === 0
        ? 'pikachu-tile-glide-a z-10'
        : 'pikachu-tile-glide-b z-10'
      : moveAnimClass;

    const glideStyle: React.CSSProperties | undefined = hasGlide && moveDelta
      ? ({
          '--tile-from-x': `calc(${-moveDelta.dc} * (100% + 2.5px))`,
          '--tile-from-y': `calc(${-moveDelta.dr} * (100% + 2.5px))`,
          '--tile-glide-ms': `${Math.min(320, 165 + moveDelta.dist * 26)}ms`,
        } as React.CSSProperties)
      : undefined;

    const stateMotion = isMatchedFlash
      ? basicMode
        ? 'opacity-0 scale-90 z-20'
        : 'pikachu-tile-vanish z-20'
      : isMismatchShake
      ? basicMode
        ? 'z-20'
        : 'pikachu-tile-shake z-20'
      : isSelected
      ? 'scale-[1.035] z-20'
      : isHinted
      ? basicMode
        ? 'scale-[1.02] z-20'
        : 'pikachu-tile-hint z-20'
      : glideClass;

    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onSelect}
        aria-label={sprite.name}
        aria-pressed={isSelected}
        title={sprite.name}
        style={stateMotion === glideClass ? glideStyle : undefined}
        className={`relative aspect-square sm:aspect-[11/12] w-full rounded-[5px] border transition-[background-color,border-color,box-shadow,transform] duration-150 select-none flex items-center justify-center p-[1.5%] sm:p-[2%] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-default ${baseBg} ${stateMotion}`}
      >
        <img
          src={sprite.dataUrl}
          alt={sprite.name}
          width={208}
          height={208}
          decoding="async"
          draggable={false}
          className="pikachu-sprite-crisp w-full h-full object-contain pointer-events-none select-none"
        />
      </button>
    );
  }
);

PikachuTile.displayName = 'PikachuTile';
