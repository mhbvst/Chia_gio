import React, { useId } from 'react';
import { formatRankLabel, isRedSuit } from './SolitaireEngine';
import {
  getSolitaireCardBackMeta,
  getSolitaireCardFaceStyle,
  getSolitaireShadowConfig,
} from './SolitaireThemes';
import type {
  SolitaireCardBack,
  SolitaireCardFaceStyle,
  SolitaireRank,
  SolitaireShadowIntensity,
  SolitaireSuit,
} from './SolitaireTypes';

export const SolitaireLogo: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="solLogoFelt" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#14532D" />
        <stop offset="100%" stopColor="#052E16" />
      </linearGradient>
      <linearGradient id="solLogoGoldTrim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    <rect
      x="2"
      y="2"
      width="60"
      height="60"
      rx="14"
      fill="url(#solLogoFelt)"
      stroke="url(#solLogoGoldTrim)"
      strokeWidth="2"
    />
    <g transform="translate(13, 15) rotate(-11)">
      <rect
        x="0"
        y="0"
        width="26"
        height="36"
        rx="4"
        fill="#FCF9F0"
        stroke="#D6CFC0"
        strokeWidth="1.2"
      />
      <path
        d="M13 24 C13 24 6 19.5 6 14.8 C6 12.6 7.8 11 9.8 11 C11.2 11 12.4 11.8 13 12.9 C13.6 11.8 14.8 11 16.2 11 C18.2 11 20 12.6 20 14.8 C20 19.5 13 24 13 24 Z"
        fill="#C81E2B"
      />
    </g>
    <g transform="translate(26, 12) rotate(8)">
      <rect
        x="0"
        y="0"
        width="27"
        height="38"
        rx="4"
        fill="#FFFFFF"
        stroke="#D4AF37"
        strokeWidth="1.4"
      />
      <text
        x="5.5"
        y="10.5"
        fill="#141923"
        fontSize="8.2"
        fontWeight="900"
        fontFamily="Georgia, serif"
      >
        A
      </text>
      <path
        d="M13.5 13 C13.5 13 7 18.8 7 22.8 C7 25.1 8.9 26.8 11.1 26.8 C12.1 26.8 12.9 26.4 13.4 25.7 C13.2 27.6 12.4 29 11.1 29.8 H15.9 C14.6 29 13.8 27.6 13.6 25.7 C14.1 26.4 14.9 26.8 15.9 26.8 C18.1 26.8 20 25.1 20 22.8 C20 18.8 13.5 13 13.5 13 Z"
        fill="#141923"
      />
    </g>
  </svg>
);

const SUIT_PATHS: Record<SolitaireSuit, string> = {
  hearts:
    'M12 21.4 C12 21.4 2.4 14.9 2.4 8.3 C2.4 5.1 4.9 2.6 8 2.6 C9.9 2.6 11.4 3.7 12 5.2 C12.6 3.7 14.1 2.6 16 2.6 C19.1 2.6 21.6 5.1 21.6 8.3 C21.6 14.9 12 21.4 12 21.4 Z',
  diamonds: 'M12 1.8 L20.6 12 L12 22.2 L3.4 12 Z',
  spades:
    'M12 2 C12 2 3.1 9.3 3.1 14.2 C3.1 17 5.2 19 8 19 C9.5 19 10.7 18.3 11.4 17.2 C11.1 19.6 10.1 21 8.3 21.9 H15.7 C13.9 21 12.9 19.6 12.6 17.2 C13.3 18.3 14.5 19 16 19 C18.8 19 20.9 17 20.9 14.2 C20.9 9.3 12 2 12 2 Z',
  clubs:
    'M12 2.3 C9.5 2.3 7.6 4.2 7.6 6.7 C7.6 7.9 8.1 9 8.9 9.8 C8.4 9.6 7.8 9.5 7.2 9.5 C4.8 9.5 2.8 11.4 2.8 13.9 C2.8 16.3 4.8 18.2 7.2 18.2 C9.1 18.2 10.6 17.1 11.3 15.6 C11.1 18.5 10.2 20.7 8.4 21.7 H15.6 C13.8 20.7 12.9 18.5 12.7 15.6 C13.4 17.1 14.9 18.2 16.8 18.2 C19.2 18.2 21.2 16.3 21.2 13.9 C21.2 11.4 19.2 9.5 16.8 9.5 C16.2 9.5 15.6 9.6 15.1 9.8 C15.9 9 16.4 7.9 16.4 6.7 C16.4 4.2 14.5 2.3 12 2.3 Z',
};

export const SuitSvg: React.FC<{
  suit: SolitaireSuit;
  className?: string;
  color?: string;
}> = ({ suit, className = 'w-4 h-4', color }) => {
  const fill = color ?? (isRedSuit(suit) ? '#C81E2B' : '#141923');
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={SUIT_PATHS[suit]} fill={fill} />
    </svg>
  );
};

function renderSuitGlyph(
  suit: SolitaireSuit,
  cx: number,
  cy: number,
  size: number,
  color: string,
  inverted = false
) {
  const scale = size / 24;
  const transform = inverted
    ? `translate(${cx}, ${cy}) rotate(180) scale(${scale}) translate(-12, -12)`
    : `translate(${cx}, ${cy}) scale(${scale}) translate(-12, -12)`;

  return (
    <g transform={transform}>
      <path d={SUIT_PATHS[suit]} fill={color} />
    </g>
  );
}

// Balanced classic playing card pip layout inside central region [25..75] x [28..112]
const PIP_LAYOUTS: Record<number, Array<[number, number, boolean?]>> = {
  2: [
    [50, 32, false],
    [50, 108, true],
  ],
  3: [
    [50, 32, false],
    [50, 70, false],
    [50, 108, true],
  ],
  4: [
    [36, 32, false],
    [64, 32, false],
    [36, 108, true],
    [64, 108, true],
  ],
  5: [
    [36, 32, false],
    [64, 32, false],
    [50, 70, false],
    [36, 108, true],
    [64, 108, true],
  ],
  6: [
    [36, 32, false],
    [64, 32, false],
    [36, 70, false],
    [64, 70, false],
    [36, 108, true],
    [64, 108, true],
  ],
  7: [
    [36, 32, false],
    [64, 32, false],
    [50, 51, false],
    [36, 70, false],
    [64, 70, false],
    [36, 108, true],
    [64, 108, true],
  ],
  8: [
    [36, 32, false],
    [64, 32, false],
    [50, 51, false],
    [36, 70, false],
    [64, 70, false],
    [50, 89, true],
    [36, 108, true],
    [64, 108, true],
  ],
  9: [
    [36, 30, false],
    [64, 30, false],
    [36, 56, false],
    [64, 56, false],
    [50, 70, false],
    [36, 84, true],
    [64, 84, true],
    [36, 110, true],
    [64, 110, true],
  ],
  10: [
    [36, 30, false],
    [64, 30, false],
    [50, 43, false],
    [36, 56, false],
    [64, 56, false],
    [36, 84, true],
    [64, 84, true],
    [50, 97, true],
    [36, 110, true],
    [64, 110, true],
  ],
};

interface CourtPalette {
  robePrimary: string;
  robeSecondary: string;
  collarHex: string;
  hairHex: string;
  skinHex: string;
  propAccent: string;
}

function getCourtPalette(rank: 11 | 12 | 13, suit: SolitaireSuit): CourtPalette {
  if (suit === 'hearts') {
    return {
      robePrimary: rank === 12 ? '#B91C1C' : '#991B1B',
      robeSecondary: rank === 13 ? '#1E3A8A' : '#D97706',
      collarHex: '#FEF3C7',
      hairHex: rank === 12 ? '#92400E' : '#78350F',
      skinHex: '#FCE2C4',
      propAccent: '#F59E0B',
    };
  }
  if (suit === 'diamonds') {
    return {
      robePrimary: rank === 11 ? '#1D4ED8' : '#B91C1C',
      robeSecondary: '#D97706',
      collarHex: '#F8FAFC',
      hairHex: rank === 12 ? '#D97706' : '#854D0E',
      skinHex: '#FDE5CC',
      propAccent: '#38BDF8',
    };
  }
  if (suit === 'clubs') {
    return {
      robePrimary: rank === 12 ? '#0F766E' : '#1E293B',
      robeSecondary: '#B45309',
      collarHex: '#FEF3C7',
      hairHex: '#1E293B',
      skinHex: '#FADDC0',
      propAccent: '#10B981',
    };
  }
  // Spades
  return {
    robePrimary: rank === 13 ? '#111827' : '#312E81',
    robeSecondary: '#CA8A04',
    collarHex: '#F1F5F9',
    hairHex: rank === 13 ? '#334155' : '#0F172A',
    skinHex: '#F8DEC4',
    propAccent: '#EAB308',
  };
}

/**
 * Renders one symmetrical half-bust (y: 16..70) for each of the 12 Royal Court cards.
 * Mirrored 180 degrees at the center waist to form an authentic double-headed playing card!
 */
function renderRoyalBustHalf(
  rank: 11 | 12 | 13,
  suit: SolitaireSuit,
  suitColor: string,
  goldHex: string
) {
  const pal = getCourtPalette(rank, suit);
  const isProfile =
    (rank === 11 && (suit === 'hearts' || suit === 'spades')) ||
    (rank === 13 && suit === 'diamonds');

  return (
    <g>
      {/* Subtle heritage radial backdrop behind bust */}
      <circle cx="50" cy="43" r="19" fill={goldHex} fillOpacity="0.1" />

      {/* Ornate Robe & Mantle (y: 50..70) */}
      <path
        d="M27 70 C28 56 37 50 50 50 C63 50 72 56 73 70 Z"
        fill={pal.robePrimary}
      />
      {/* Diagonal sash & trim */}
      <path
        d={
          suit === 'diamonds' || suit === 'spades'
            ? 'M35 70 L53 50 L62 50 L44 70 Z'
            : 'M39 70 L50 51 L61 70 Z'
        }
        fill={pal.robeSecondary}
      />
      <path
        d="M42 52 Q50 58 58 52"
        fill="none"
        stroke={pal.collarHex}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Chest suit medallion */}
      {renderSuitGlyph(suit, 50, 62.5, 8.5, goldHex, false)}

      {/* Hair / Coiffure behind head */}
      {rank === 11 && (
        <path
          d="M40 43 C38 35 42 30 50 30 C58 30 62 35 60 43"
          fill={pal.hairHex}
        />
      )}
      {rank === 12 && (
        <path
          d="M37 49 C36 35 42 29 50 29 C58 29 64 35 63 49 L59 51 L41 51 Z"
          fill={pal.hairHex}
        />
      )}
      {rank === 13 && (
        <path
          d="M38 46 C37 35 42 29 50 29 C58 29 63 35 62 46 Z"
          fill={pal.hairHex}
        />
      )}

      {/* Face (oval or classic side-profile for J♥, J♠, K♦) */}
      <ellipse
        cx={isProfile ? 49 : 50}
        cy="41"
        rx={isProfile ? 7.8 : 8.2}
        ry="9.2"
        fill={pal.skinHex}
        stroke="#B45309"
        strokeWidth="0.7"
      />

      {/* Facial Features */}
      {isProfile ? (
        <g>
          <circle cx="52.5" cy="40" r="0.9" fill="#1E293B" />
          <path
            d="M55.5 39 L57.2 41.5 L55.2 42.5"
            fill={pal.skinHex}
            stroke="#9A3412"
            strokeWidth="0.65"
          />
          <path d="M51.5 44.5 H54.5" stroke="#9A3412" strokeWidth="0.7" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <circle cx="47.2" cy="40" r="0.85" fill="#1E293B" />
          <circle cx="52.8" cy="40" r="0.85" fill="#1E293B" />
          <path
            d="M49.5 41.2 L49 43 L50.5 43.2"
            fill="none"
            stroke="#9A3412"
            strokeWidth="0.65"
            strokeLinecap="round"
          />
          <path
            d="M47.8 45.2 Q50 46.5 52.2 45.2"
            fill="none"
            stroke={rank === 12 ? '#B91C1C' : '#7C2D12'}
            strokeWidth="0.8"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* King Royal Beard (4 distinct beard silhouettes across K♥, K♦, K♣, K♠) */}
      {rank === 13 && suit === 'hearts' && (
        <path
          d="M42.5 44.5 C43 50.5 46.5 53 50 53 C53.5 53 57 50.5 57.5 44.5 L54 47.5 L50 46.5 L46 47.5 Z"
          fill={pal.hairHex}
        />
      )}
      {rank === 13 && suit === 'diamonds' && (
        <path
          d="M44 45.5 L50 53.5 L56 45.5 L52 47.5 L48 47.5 Z"
          fill={pal.hairHex}
        />
      )}
      {rank === 13 && suit === 'clubs' && (
        <g fill={pal.hairHex}>
          <path d="M43 45.5 C44 51 47 52.8 50 52.8 C53 52.8 56 51 57 45.5 Z" />
          <path d="M46 44.5 Q50 43 54 44.5" stroke={pal.hairHex} strokeWidth="1.4" />
        </g>
      )}
      {rank === 13 && suit === 'spades' && (
        <path
          d="M42 44 C42 51.5 46 54 50 54 C54 54 58 51.5 58 44 L54.5 46.8 L50 45.5 L45.5 46.8 Z"
          fill="#334155"
        />
      )}

      {/* Headgear per Rank & Suit (12 distinct crowns / tiaras / caps) */}
      {rank === 11 && suit === 'hearts' && (
        <g>
          <path d="M39 34 Q50 24 61 34 L58 36 H42 Z" fill="#991B1B" stroke={goldHex} strokeWidth="0.9" />
          <path d="M43 27 Q35 20 33 26" fill="none" stroke="#FEF3C7" strokeWidth="2.1" strokeLinecap="round" />
        </g>
      )}
      {rank === 11 && suit === 'diamonds' && (
        <g>
          <path d="M40 34 L45 25 L55 25 L60 34 Z" fill="#1D4ED8" stroke={goldHex} strokeWidth="0.9" />
          <path d="M55 25 Q63 20 65 26" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {rank === 11 && suit === 'clubs' && (
        <g>
          <path d="M40 34 C42 26 58 26 60 34 Z" fill="#0F766E" stroke={goldHex} strokeWidth="0.9" />
          <circle cx="50" cy="27" r="2.2" fill={goldHex} />
        </g>
      )}
      {rank === 11 && suit === 'spades' && (
        <g>
          <path d="M40 34 L50 23 L60 34 Z" fill="#111827" stroke={goldHex} strokeWidth="0.9" />
          <path d="M51 24 Q62 19 64 25" fill="none" stroke="#E2E8F0" strokeWidth="1.9" strokeLinecap="round" />
        </g>
      )}

      {rank === 12 && suit === 'hearts' && (
        <g>
          <path d="M41 33 L44 24 L50 28 L56 24 L59 33 Z" fill="#FACC15" stroke="#92400E" strokeWidth="0.7" />
          <circle cx="50" cy="29.5" r="1.4" fill="#DC2626" />
        </g>
      )}
      {rank === 12 && suit === 'diamonds' && (
        <g>
          <path d="M40 33 L46 23 L50 26 L54 23 L60 33 Z" fill="#FDE047" stroke="#854D0E" strokeWidth="0.7" />
          <polygon points="50,21 52.5,25 50,29 47.5,25" fill="#38BDF8" />
        </g>
      )}
      {rank === 12 && suit === 'clubs' && (
        <g>
          <path d="M41 33 C43 25 57 25 59 33 Z" fill="#FACC15" stroke="#92400E" strokeWidth="0.7" />
          <circle cx="46" cy="26" r="1.7" fill="#10B981" />
          <circle cx="50" cy="24" r="1.9" fill="#10B981" />
          <circle cx="54" cy="26" r="1.7" fill="#10B981" />
        </g>
      )}
      {rank === 12 && suit === 'spades' && (
        <g>
          <path d="M39 34 L42 23 L46 28 L50 21 L54 28 L58 23 L61 34 Z" fill="#E2E8F0" stroke="#334155" strokeWidth="0.75" />
          <circle cx="50" cy="29" r="1.5" fill="#4338CA" />
        </g>
      )}

      {rank === 13 && (
        <g>
          <path
            d="M39 33 L42 21 L46.5 27 L50 19.5 L53.5 27 L58 21 L61 33 Z"
            fill={suit === 'spades' ? '#FACC15' : '#FBBF24'}
            stroke="#78350F"
            strokeWidth="0.8"
          />
          <rect x="39.5" y="31.5" width="21" height="2.4" rx="1" fill={goldHex} stroke="#78350F" strokeWidth="0.5" />
          <circle cx="50" cy="28" r="1.5" fill={suitColor} />
        </g>
      )}

      {/* Signature Prop / Weapon / Emblem for all 12 J, Q, K */}
      {rank === 11 && suit === 'hearts' && (
        <g>
          {/* Golden Heart Chalice / Staff */}
          <line x1="65" y1="31" x2="65" y2="68" stroke="#D97706" strokeWidth="1.6" />
          <path d="M61 27 H69 L67 33 H63 Z" fill="#FACC15" stroke="#92400E" strokeWidth="0.6" />
        </g>
      )}
      {rank === 11 && suit === 'diamonds' && (
        <g>
          {/* Diamond Halberd */}
          <line x1="65" y1="24" x2="65" y2="68" stroke="#64748B" strokeWidth="1.6" />
          <polygon points="65,19 69,25 65,31 61,25" fill="#94A3B8" stroke="#334155" strokeWidth="0.6" />
        </g>
      )}
      {rank === 11 && suit === 'clubs' && (
        <g>
          {/* Trefoil Pike */}
          <line x1="65" y1="27" x2="65" y2="68" stroke="#92400E" strokeWidth="1.6" />
          {renderSuitGlyph('clubs', 65, 24, 9.5, '#0F766E', false)}
        </g>
      )}
      {rank === 11 && suit === 'spades' && (
        <g>
          {/* Spade Partisan */}
          <line x1="65" y1="26" x2="65" y2="68" stroke="#475569" strokeWidth="1.6" />
          {renderSuitGlyph('spades', 65, 23, 10, '#1E293B', false)}
        </g>
      )}

      {rank === 12 && suit === 'hearts' && (
        <g>
          {/* Queen of Hearts Rose */}
          <line x1="33" y1="47" x2="33" y2="68" stroke="#15803D" strokeWidth="1.5" />
          <circle cx="33" cy="44" r="3.6" fill="#DC2626" />
          <circle cx="32.2" cy="43.2" r="1.4" fill="#FCA5A5" />
        </g>
      )}
      {rank === 12 && suit === 'diamonds' && (
        <g>
          {/* Queen of Diamonds Crystal Scepter */}
          <line x1="33" y1="45" x2="33" y2="68" stroke="#D97706" strokeWidth="1.5" />
          <polygon points="33,38 37,43 33,48 29,43" fill="#38BDF8" stroke="#0369A1" strokeWidth="0.6" />
        </g>
      )}
      {rank === 12 && suit === 'clubs' && (
        <g>
          {/* Queen of Clubs Royal Fan */}
          <path d="M33 63 L27 49 Q33 44 39 49 Z" fill="#FDE68A" stroke="#92400E" strokeWidth="0.7" />
          <line x1="33" y1="47" x2="33" y2="63" stroke="#92400E" strokeWidth="0.6" />
        </g>
      )}
      {rank === 12 && suit === 'spades' && (
        <g>
          {/* Queen of Spades Pallas Spear */}
          <line x1="66" y1="22" x2="66" y2="68" stroke="#94A3B8" strokeWidth="1.6" />
          <polygon points="66,18 69,24 63,24" fill="#CBD5E1" stroke="#334155" strokeWidth="0.6" />
        </g>
      )}

      {rank === 13 && suit === 'hearts' && (
        <g>
          {/* Suicide King Sword raised behind crown */}
          <path d="M64 24 L68 20 L66 31" fill="none" stroke="#CBD5E1" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="66" y1="27" x2="66" y2="68" stroke="#94A3B8" strokeWidth="1.8" />
          <line x1="61.5" y1="58" x2="70.5" y2="58" stroke="#D97706" strokeWidth="1.8" />
        </g>
      )}
      {rank === 13 && suit === 'diamonds' && (
        <g>
          {/* King of Diamonds Royal Axe */}
          <line x1="65" y1="25" x2="65" y2="68" stroke="#78350F" strokeWidth="1.7" />
          <path d="M65 24 C71 22 72 32 65 31 Z" fill="#CBD5E1" stroke="#334155" strokeWidth="0.7" />
        </g>
      )}
      {rank === 13 && suit === 'clubs' && (
        <g>
          {/* King of Clubs Imperial Orb */}
          <circle cx="33" cy="54" r="4.3" fill="#FACC15" stroke="#92400E" strokeWidth="0.7" />
          <path d="M33 47 V50 M31.5 48.5 H34.5" stroke="#92400E" strokeWidth="1" />
          <line x1="66" y1="27" x2="66" y2="68" stroke="#CBD5E1" strokeWidth="1.7" />
        </g>
      )}
      {rank === 13 && suit === 'spades' && (
        <g>
          {/* King of Spades Golden Harp Emblem & Broadsword */}
          <path d="M30 56 C29 48 37 48 36 56 Z" fill="none" stroke="#FACC15" strokeWidth="1.4" />
          <line x1="33" y1="50" x2="33" y2="56" stroke="#FACC15" strokeWidth="0.7" />
          <line x1="66" y1="24" x2="66" y2="68" stroke="#E2E8F0" strokeWidth="1.8" />
          <line x1="62" y1="58" x2="70" y2="58" stroke="#EAB308" strokeWidth="1.8" />
        </g>
      )}
    </g>
  );
}

function renderCourtArtwork(
  rank: 11 | 12 | 13,
  suit: SolitaireSuit,
  suitColor: string,
  goldHex: string,
  clipId: string
) {
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <rect x="24" y="14" width="52" height="112" rx="3" />
        </clipPath>
      </defs>

      {/* Double-line Luxury Court Panel Frame */}
      <rect
        x="23"
        y="13"
        width="54"
        height="114"
        rx="4"
        fill="#FAF6EC"
        stroke={goldHex}
        strokeWidth="1.25"
      />
      <rect
        x="25.2"
        y="15.2"
        width="49.6"
        height="109.6"
        rx="2.5"
        fill="none"
        stroke={suitColor}
        strokeOpacity="0.22"
        strokeWidth="0.75"
      />

      {/* Clipped Double-Headed Royal Portrait */}
      <g clipPath={`url(#${clipId})`}>
        {/* Top Upright Half */}
        {renderRoyalBustHalf(rank, suit, suitColor, goldHex)}

        {/* Bottom Mirrored Half (180° symmetrical playing card design) */}
        <g transform="rotate(180 50 70)">
          {renderRoyalBustHalf(rank, suit, suitColor, goldHex)}
        </g>

        {/* Central Waist Ornamental Sash Line */}
        <line
          x1="24"
          y1="70"
          x2="76"
          y2="70"
          stroke={goldHex}
          strokeWidth="1.4"
          strokeOpacity="0.85"
        />
        <circle cx="50" cy="70" r="4.2" fill="#FAF6EC" stroke={goldHex} strokeWidth="1.1" />
        <polygon points="50,67.2 52.8,70 50,72.8 47.2,70" fill={suitColor} />
      </g>
    </g>
  );
}

export const CardBackSvg: React.FC<{
  cardBack: SolitaireCardBack;
  className?: string;
}> = ({ cardBack, className = 'w-full h-full' }) => {
  const uid = useId().replace(/:/g, '');
  const meta = getSolitaireCardBackMeta(cardBack);
  const patId = `solBackPat_${cardBack}_${uid}`;

  return (
    <svg viewBox="0 0 100 140" className={className} aria-hidden="true">
      <defs>
        {cardBack === 'classic-blue' && (
          <pattern id={patId} width="10" height="10" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill={meta.primaryHex} />
            <path
              d="M0 5 L5 0 L10 5 L5 10 Z"
              fill="none"
              stroke={meta.accentHex}
              strokeOpacity="0.45"
              strokeWidth="0.85"
            />
            <circle cx="5" cy="5" r="0.9" fill={meta.accentHex} fillOpacity="0.45" />
          </pattern>
        )}
        {cardBack === 'royal-red' && (
          <pattern id={patId} width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="12" height="12" fill={meta.primaryHex} />
            <circle
              cx="6"
              cy="6"
              r="4.2"
              fill="none"
              stroke={meta.accentHex}
              strokeOpacity="0.4"
              strokeWidth="0.85"
            />
            <circle cx="6" cy="6" r="1.4" fill={meta.accentHex} fillOpacity="0.48" />
          </pattern>
        )}
        {cardBack === 'diamond-pattern' && (
          <pattern id={patId} width="14" height="14" patternUnits="userSpaceOnUse">
            <rect width="14" height="14" fill={meta.secondaryHex} />
            <polygon
              points="7,0.8 13.2,7 7,13.2 0.8,7"
              fill={meta.primaryHex}
              stroke={meta.accentHex}
              strokeOpacity="0.55"
              strokeWidth="0.8"
            />
            <polygon points="7,4 10,7 7,10 4,7" fill={meta.accentHex} fillOpacity="0.22" />
          </pattern>
        )}
        {cardBack === 'vintage-gold' && (
          <pattern id={patId} width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill={meta.secondaryHex} />
            <path
              d="M0 16 L8 0 L16 16 M0 8 L8 16 L16 8"
              fill="none"
              stroke={meta.accentHex}
              strokeOpacity="0.42"
              strokeWidth="0.95"
            />
            <circle cx="8" cy="8" r="1.3" fill={meta.accentHex} fillOpacity="0.5" />
          </pattern>
        )}
        {cardBack === 'emerald' && (
          <pattern id={patId} width="14" height="14" patternUnits="userSpaceOnUse">
            <rect width="14" height="14" fill={meta.primaryHex} />
            <circle cx="7" cy="4.2" r="2" fill={meta.accentHex} fillOpacity="0.3" />
            <circle cx="7" cy="9.8" r="2" fill={meta.accentHex} fillOpacity="0.3" />
            <circle cx="4.2" cy="7" r="2" fill={meta.accentHex} fillOpacity="0.3" />
            <circle cx="9.8" cy="7" r="2" fill={meta.accentHex} fillOpacity="0.3" />
          </pattern>
        )}
        {cardBack === 'midnight' && (
          <pattern id={patId} width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill={meta.secondaryHex} />
            <path
              d="M0 8 H16 M8 0 V16"
              stroke={meta.accentHex}
              strokeOpacity="0.14"
              strokeWidth="0.7"
            />
            <circle cx="8" cy="8" r="1.1" fill={meta.accentHex} fillOpacity="0.6" />
            <circle cx="2" cy="3" r="0.6" fill="#FFFFFF" fillOpacity="0.35" />
          </pattern>
        )}
      </defs>

      {/* Outer crisp pearl-ivory card border */}
      <rect
        x="1"
        y="1"
        width="98"
        height="138"
        rx="7.5"
        fill="#FCF9F0"
        stroke="#CBD5E1"
        strokeWidth="1.4"
      />

      {/* Inner patterned face */}
      <rect
        x="5.5"
        y="5.5"
        width="89"
        height="129"
        rx="5"
        fill={
          cardBack === 'minimal' || cardBack === 'premium-ornament'
            ? meta.secondaryHex
            : `url(#${patId})`
        }
        stroke={meta.accentHex}
        strokeOpacity="0.75"
        strokeWidth="1.2"
      />

      {/* Minimal Geometric (8) */}
      {cardBack === 'minimal' && (
        <g>
          <rect
            x="11"
            y="11"
            width="78"
            height="118"
            rx="3.5"
            fill="none"
            stroke={meta.accentHex}
            strokeOpacity="0.45"
            strokeWidth="0.9"
          />
          <line x1="11" y1="32" x2="89" y2="108" stroke={meta.accentHex} strokeOpacity="0.14" strokeWidth="1" />
          <line x1="89" y1="32" x2="11" y2="108" stroke={meta.accentHex} strokeOpacity="0.14" strokeWidth="1" />
          <polygon
            points="50,48 64,70 50,92 36,70"
            fill={meta.primaryHex}
            stroke={meta.accentHex}
            strokeWidth="1.6"
          />
          <polygon points="50,58 57,70 50,82 43,70" fill={meta.accentHex} />
        </g>
      )}

      {/* Vintage Classic / Premium Ornament (4) */}
      {cardBack === 'premium-ornament' && (
        <g>
          <rect
            x="10.5"
            y="10.5"
            width="79"
            height="119"
            rx="4"
            fill="none"
            stroke="#FACC15"
            strokeWidth="1.25"
            strokeOpacity="0.9"
          />
          <rect
            x="14.5"
            y="14.5"
            width="71"
            height="111"
            rx="3"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="0.75"
            strokeDasharray="3 2"
          />
          <circle cx="19" cy="19" r="2.2" fill="#FACC15" />
          <circle cx="81" cy="19" r="2.2" fill="#FACC15" />
          <circle cx="19" cy="121" r="2.2" fill="#FACC15" />
          <circle cx="81" cy="121" r="2.2" fill="#FACC15" />
          <circle
            cx="50"
            cy="70"
            r="20"
            fill="#5C0B20"
            stroke="#FACC15"
            strokeWidth="1.5"
          />
          <path d="M39 74 L41 61 L46 66 L50 58 L54 66 L59 61 L61 74 Z" fill="#FACC15" />
          <rect x="40" y="76" width="20" height="2.6" rx="1" fill="#FDE68A" />
        </g>
      )}

      {/* Symmetry Inner Frame & Central Medallion for all 6 patterned luxury backs */}
      {cardBack !== 'minimal' && cardBack !== 'premium-ornament' && (
        <g>
          <rect
            x="10"
            y="10"
            width="80"
            height="120"
            rx="3.5"
            fill="none"
            stroke={meta.accentHex}
            strokeOpacity="0.78"
            strokeWidth="1"
          />
          <circle cx="14.5" cy="14.5" r="1.4" fill={meta.accentHex} fillOpacity="0.8" />
          <circle cx="85.5" cy="14.5" r="1.4" fill={meta.accentHex} fillOpacity="0.8" />
          <circle cx="14.5" cy="125.5" r="1.4" fill={meta.accentHex} fillOpacity="0.8" />
          <circle cx="85.5" cy="125.5" r="1.4" fill={meta.accentHex} fillOpacity="0.8" />
          <circle
            cx="50"
            cy="70"
            r="15.5"
            fill={meta.secondaryHex}
            fillOpacity="0.94"
            stroke={meta.accentHex}
            strokeWidth="1.25"
          />
          <polygon
            points="50,58.5 59.5,70 50,81.5 40.5,70"
            fill="none"
            stroke={meta.accentHex}
            strokeWidth="1.15"
          />
          <circle cx="50" cy="70" r="3.5" fill={meta.accentHex} fillOpacity="0.9" />
        </g>
      )}
    </svg>
  );
};

export const PlayingCardSvg: React.FC<{
  suit: SolitaireSuit;
  rank: SolitaireRank;
  faceUp: boolean;
  cardBack: SolitaireCardBack;
  cardFaceStyle?: SolitaireCardFaceStyle;
  shadowIntensity?: SolitaireShadowIntensity;
  cardEffectsEnabled?: boolean;
  interactive?: boolean;
  justFlipped?: boolean;
  justPlaced?: boolean;
  selected?: boolean;
  hinted?: boolean;
  className?: string;
}> = ({
  suit,
  rank,
  faceUp,
  cardBack,
  cardFaceStyle = 'royal-ivory',
  shadowIntensity = 'medium',
  cardEffectsEnabled = true,
  interactive = false,
  justFlipped = false,
  justPlaced = false,
  selected = false,
  hinted = false,
  className = 'w-full h-full',
}) => {
  const uid = useId().replace(/:/g, '');
  const shadowCfg = getSolitaireShadowConfig(shadowIntensity);
  const faceCfg = getSolitaireCardFaceStyle(cardFaceStyle);

  const flipClass = cardEffectsEnabled && justFlipped ? 'sol-card-flip-3d' : '';
  const placeClass = cardEffectsEnabled && justPlaced ? 'sol-card-place-settle' : '';
  const hoverClass =
    cardEffectsEnabled && interactive && !selected
      ? 'hover:-translate-y-0.5 hover:ring-1 hover:ring-white/75'
      : '';

  if (!faceUp) {
    return (
      <div
        className={`relative select-none rounded-[8px] overflow-hidden transition-transform duration-150 ${
          shadowCfg.restShadowClass
        } ${hinted ? 'ring-2 ring-amber-300' : ''} ${className}`}
      >
        <CardBackSvg cardBack={cardBack} className="w-full h-full block" />
      </div>
    );
  }

  const suitColor = isRedSuit(suit) ? faceCfg.redHex : faceCfg.blackHex;
  const rankStr = formatRankLabel(rank);
  const isHighContrast = cardFaceStyle === 'high-contrast';
  const borderStroke = selected
    ? '#F59E0B'
    : hinted
    ? '#38BDF8'
    : faceCfg.outerBorderHex;

  return (
    <div
      className={`relative select-none rounded-[8px] overflow-hidden transition-all duration-150 ${
        selected
          ? 'ring-2 ring-amber-400 -translate-y-1 shadow-[0_8px_20px_rgba(251,191,36,0.45)]'
          : hinted
          ? 'ring-2 ring-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.6)]'
          : `${shadowCfg.restShadowClass} ${hoverClass}`
      } ${flipClass} ${placeClass} ${className}`}
    >
      <svg viewBox="0 0 100 140" className="w-full h-full block" aria-hidden="true">
        {/* Card Stock Base */}
        <rect
          x="1"
          y="1"
          width="98"
          height="138"
          rx="7.5"
          fill={faceCfg.bgHex}
          stroke={borderStroke}
          strokeWidth={selected || hinted ? '2.2' : '1.35'}
        />

        {/* Delicate inner highlight edge */}
        <rect
          x="3"
          y="3"
          width="94"
          height="134"
          rx="6"
          fill="none"
          stroke={faceCfg.innerBorderHex}
          strokeWidth="0.65"
        />

        {/* TOP-LEFT INDEX: Value + Suit directly underneath */}
        <text
          x="13"
          y="17.5"
          textAnchor="middle"
          fill={suitColor}
          fontSize={
            rank === 10
              ? isHighContrast
                ? '16'
                : '15'
              : isHighContrast
              ? '18'
              : '17'
          }
          fontWeight="800"
          fontFamily={faceCfg.rankFontFamily}
          letterSpacing={rank === 10 ? '-1.5' : '-0.3'}
        >
          {rankStr}
        </text>
        {renderSuitGlyph(suit, 13, 26, isHighContrast ? 12 : 11.2, suitColor, false)}

        {/* BOTTOM-RIGHT INDEX: Symmetrical 180° rotated Value + Suit */}
        <g transform="rotate(180 50 70)">
          <text
            x="13"
            y="17.5"
            textAnchor="middle"
            fill={suitColor}
            fontSize={
              rank === 10
                ? isHighContrast
                  ? '16'
                  : '15'
                : isHighContrast
                ? '18'
                : '17'
            }
            fontWeight="800"
            fontFamily={faceCfg.rankFontFamily}
            letterSpacing={rank === 10 ? '-1.5' : '-0.3'}
          >
            {rankStr}
          </text>
          {renderSuitGlyph(suit, 13, 26, isHighContrast ? 12 : 11.2, suitColor, false)}
        </g>

        {/* CENTER ARTWORK: Aces, 2..10 Pips, or 12 Unique J/Q/K Courts */}
        {rank === 1 && (
          <g>
            {suit === 'spades' ? (
              <>
                <circle
                  cx="50"
                  cy="70"
                  r="25"
                  fill="none"
                  stroke={faceCfg.courtGoldHex}
                  strokeOpacity="0.68"
                  strokeWidth="1.4"
                  strokeDasharray="3.2 2"
                />
                <circle
                  cx="50"
                  cy="70"
                  r="21"
                  fill="none"
                  stroke={suitColor}
                  strokeOpacity="0.16"
                  strokeWidth="0.9"
                />
                {renderSuitGlyph('spades', 50, 70, 38, suitColor, false)}
              </>
            ) : (
              <>
                <circle
                  cx="50"
                  cy="70"
                  r="22"
                  fill="none"
                  stroke={suitColor}
                  strokeOpacity="0.12"
                  strokeWidth="1"
                />
                {renderSuitGlyph(suit, 50, 70, 40, suitColor, false)}
              </>
            )}
          </g>
        )}

        {rank >= 2 && rank <= 10 && (
          <g>
            {PIP_LAYOUTS[rank].map(([px, py, inv], idx) => (
              <React.Fragment key={idx}>
                {renderSuitGlyph(
                  suit,
                  px,
                  py,
                  isHighContrast ? 16 : 15,
                  suitColor,
                  Boolean(inv)
                )}
              </React.Fragment>
            ))}
          </g>
        )}

        {(rank === 11 || rank === 12 || rank === 13) &&
          renderCourtArtwork(
            rank,
            suit,
            suitColor,
            faceCfg.courtGoldHex,
            `solCourtClip_${rank}_${suit}_${uid}`
          )}
      </svg>
    </div>
  );
};
