import React from 'react';
import {
  Award,
  CalendarCheck,
  Crown,
  Flag,
  Sparkles,
  Timer,
} from 'lucide-react';
import type { MinesweeperAchievementId } from './MinesweeperTypes';

export const MinesweeperLogo: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg
    viewBox="0 0 64 64"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="msLogoBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#163A5F" />
        <stop offset="100%" stopColor="#09192C" />
      </linearGradient>
    </defs>
    <rect
      x="2"
      y="2"
      width="60"
      height="60"
      rx="14"
      fill="url(#msLogoBg)"
      stroke="#38BDF8"
      strokeOpacity="0.45"
      strokeWidth="2"
    />
    <path
      d="M32 12 V20 M32 44 V52 M12 32 H20 M44 32 H52 M18 18 L23.5 23.5 M40.5 40.5 L46 46 M46 18 L40.5 23.5 M23.5 40.5 L18 46"
      stroke="#FACC15"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <circle cx="32" cy="32" r="13" fill="#0F172A" stroke="#F8FAFC" strokeWidth="2.4" />
    <circle cx="27.5" cy="27.5" r="3.2" fill="#38BDF8" />
    <path d="M41 11 L52 15 L41 20 Z" fill="#EF4444" />
    <line x1="41" y1="10" x2="41" y2="24" stroke="#F8FAFC" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const MineSvg: React.FC<{
  className?: string;
  exploded?: boolean;
}> = ({ className = 'w-4 h-4', exploded = false }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 2.5V5.5M12 18.5V21.5M2.5 12H5.5M18.5 12H21.5M5.2 5.2L7.4 7.4M16.6 16.6L18.8 18.8M18.8 5.2L16.6 7.4M7.4 16.6L5.2 18.8"
      stroke={exploded ? '#FEF08A' : '#1E293B'}
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <circle
      cx="12"
      cy="12"
      r="6.2"
      fill={exploded ? '#111827' : '#0F172A'}
      stroke={exploded ? '#FDE047' : '#475569'}
      strokeWidth="1.2"
    />
    <circle cx="10" cy="10" r="1.8" fill={exploded ? '#FACC15' : '#E2E8F0'} />
  </svg>
);

export const FlagSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <line
      x1="6.5"
      y1="4"
      x2="6.5"
      y2="19.5"
      stroke="#1E293B"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <line
      x1="6.5"
      y1="4"
      x2="6.5"
      y2="19.5"
      stroke="#CBD5E1"
      strokeWidth="1.1"
      strokeLinecap="round"
    />
    <path d="M7.5 4.2 L19.5 8.8 L7.5 13.6 Z" fill="#EF4444" stroke="#991B1B" strokeWidth="0.9" />
    <rect x="4" y="18.5" width="7" height="2.4" rx="1" fill="#334155" />
  </svg>
);

export const WrongFlagSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M7 5 L18 9 L7 13 Z" fill="#FCA5A5" opacity="0.85" />
    <line x1="6.5" y1="4.5" x2="6.5" y2="19" stroke="#64748B" strokeWidth="1.8" strokeLinecap="round" />
    <path
      d="M4.5 4.5 L19.5 19.5 M19.5 4.5 L4.5 19.5"
      stroke="#DC2626"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
  </svg>
);

export const QuestionSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M9.1 8.8a3.1 3.1 0 0 1 5.9 1.1c0 2-3 2.7-3 4.6"
      fill="none"
      stroke="#F59E0B"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="12" cy="18.2" r="1.4" fill="#F59E0B" />
  </svg>
);

export const AchievementBadgeIcon: React.FC<{
  id: MinesweeperAchievementId;
  unlocked: boolean;
}> = ({ id, unlocked }) => {
  const cls = `w-5 h-5 ${unlocked ? 'text-amber-300' : 'text-slate-500'}`;
  switch (id) {
    case 'first_victory':
      return <Award className={cls} />;
    case 'speed_solver':
      return <Timer className={cls} />;
    case 'expert_player':
      return <Crown className={cls} />;
    case 'perfect_game':
      return <Sparkles className={cls} />;
    case 'flag_master':
      return <Flag className={cls} />;
    case 'daily_champion':
      return <CalendarCheck className={cls} />;
  }
};
