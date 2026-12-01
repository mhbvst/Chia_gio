import React from 'react';
import {
  Award,
  Brain,
  CalendarCheck,
  CheckCircle2,
  Crown,
  Flame,
  Lightbulb,
  Timer,
} from 'lucide-react';
import type { SudokuAchievementId } from './SudokuTypes';

export const SudokuLogo: React.FC<{ className?: string }> = ({
  className = 'w-12 h-12',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="sdLogoBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#123861" />
        <stop offset="100%" stopColor="#081628" />
      </linearGradient>
    </defs>
    <rect
      x="2"
      y="2"
      width="60"
      height="60"
      rx="14"
      fill="url(#sdLogoBg)"
      stroke="#38BDF8"
      strokeOpacity="0.45"
      strokeWidth="2"
    />
    <rect
      x="11"
      y="11"
      width="42"
      height="42"
      rx="5"
      fill="none"
      stroke="#FACC15"
      strokeWidth="2"
    />
    <line x1="25" y1="11" x2="25" y2="53" stroke="#38BDF8" strokeOpacity="0.5" strokeWidth="1.5" />
    <line x1="39" y1="11" x2="39" y2="53" stroke="#38BDF8" strokeOpacity="0.5" strokeWidth="1.5" />
    <line x1="11" y1="25" x2="53" y2="25" stroke="#38BDF8" strokeOpacity="0.5" strokeWidth="1.5" />
    <line x1="11" y1="39" x2="53" y2="39" stroke="#38BDF8" strokeOpacity="0.5" strokeWidth="1.5" />
    <text x="18" y="21.5" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800" fontFamily="monospace">
      5
    </text>
    <text x="32" y="36" textAnchor="middle" fill="#22D3EE" fontSize="12" fontWeight="900" fontFamily="monospace">
      9
    </text>
    <text x="46" y="49.5" textAnchor="middle" fill="#FACC15" fontSize="11" fontWeight="800" fontFamily="monospace">
      3
    </text>
  </svg>
);

export const SudokuAchievementIcon: React.FC<{
  id: SudokuAchievementId;
  unlocked: boolean;
}> = ({ id, unlocked }) => {
  const cls = `w-5 h-5 ${unlocked ? 'text-amber-300' : 'text-slate-500'}`;
  switch (id) {
    case 'first_puzzle':
      return <Award className={cls} />;
    case 'beginner_master':
      return <Flame className={cls} />;
    case 'logic_master':
      return <Brain className={cls} />;
    case 'expert_solver':
      return <Crown className={cls} />;
    case 'speed_solver':
      return <Timer className={cls} />;
    case 'perfect_sudoku':
      return <CheckCircle2 className={cls} />;
    case 'no_hint':
      return <Lightbulb className={cls} />;
    case 'daily_champion':
      return <CalendarCheck className={cls} />;
  }
};
