import React from 'react';
import { Crosshair, Crown, Home, ShieldCheck, Swords, Trophy, User } from 'lucide-react';
import type { ActiveSection } from './Header';

interface BottomNavBarProps {
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection) => void;
}

const BOTTOM_ITEMS: {
  id: Exclude<ActiveSection, 'admin'>;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'diamonds', label: 'Accueil', Icon: Home },
  { id: 'accounts', label: 'Comptes', Icon: ShieldCheck },
  { id: 'sensi', label: 'Sensi IA', Icon: Crosshair },
  { id: 'tournaments', label: 'Tournois', Icon: Swords },
  { id: 'leaderboard', label: 'Top', Icon: Trophy },
  { id: 'primeshop', label: 'Prime', Icon: Crown },
  { id: 'profile', label: 'Profil', Icon: User },
];

export const BottomNavBar: React.FC<BottomNavBarProps> = ({ activeSection, onNavigate }) => {
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-400/20 bg-[#0B0F1A]/95 backdrop-blur-md"
    >
      <div className="max-w-2xl mx-auto grid grid-cols-7 gap-0.5 p-1.5">
        {BOTTOM_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-w-0 flex flex-col items-center gap-1 py-2 rounded-xl text-[10px] font-semibold whitespace-nowrap cursor-pointer ${
                isActive ? 'bg-[#2563EB]/20 text-[#38BDF8]' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
