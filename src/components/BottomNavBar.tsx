import React from 'react';
import { Gem, PlusCircle, Swords, Trophy, User } from 'lucide-react';
import type { ActiveSection } from './Header';

interface BottomNavBarProps {
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection) => void;
}

const BOTTOM_ITEMS: {
  id: Exclude<ActiveSection, 'admin' | 'primeshop'>;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'diamonds', label: 'Boutique', Icon: Gem },
  { id: 'accounts', label: 'Publier', Icon: PlusCircle },
  { id: 'tournaments', label: 'Tournois', Icon: Swords },
  { id: 'leaderboard', label: 'Classement', Icon: Trophy },
  { id: 'profile', label: 'Profil', Icon: User },
];

export const BottomNavBar: React.FC<BottomNavBarProps> = ({ activeSection, onNavigate }) => {
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-1rem)]"
    >
      <div className="kg-panel rounded-2xl px-1.5 sm:px-2 py-1.5 flex items-center gap-1 sm:gap-1.5 border border-slate-400/25 bg-[#12192B]/95 backdrop-blur-md shadow-2xl overflow-x-auto">
        {BOTTOM_ITEMS.map(({ id, label, Icon }) => {
          const isActive =
            activeSection === id || (id === 'diamonds' && activeSection === 'primeshop');
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`kg-btn-tactile group flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? id === 'accounts' || id === 'tournaments'
                    ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] text-[#0B0F1A] shadow-md'
                    : 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white shadow-md'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-110 ${
                  isActive ? '' : 'text-[#38BDF8]'
                }`}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
