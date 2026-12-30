import React from 'react';
import { ShieldCheck, ShoppingBag, UserRound } from 'lucide-react';
import type { ApkConfig } from '../services/storeService';
import { PWAInstallButton } from './PWAInstallButton';

export type ActiveSection =
  | 'diamonds'
  | 'accounts'
  | 'tournaments'
  | 'primeshop'
  | 'sensi'
  | 'leaderboard'
  | 'profile'
  | 'admin';

interface HeaderProps {
  storeName: string;
  activeSection: ActiveSection;
  onSelectClientMode: () => void;
  onSelectAdminMode: () => void;
  cartCount: number;
  onOpenCart: () => void;
  apkConfig?: ApkConfig | null;
}

export const Header: React.FC<HeaderProps> = ({
  storeName,
  activeSection,
  onSelectClientMode,
  onSelectAdminMode,
  cartCount,
  onOpenCart,
  apkConfig,
}) => {
  const isAdminMode = activeSection === 'admin';

  return (
    <header className="sticky top-0 z-40 bg-[#0B0F1A]/92 backdrop-blur-md border-b border-slate-400/15">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Top-left: Client / Admin mode toggle + Store Wordmark */}
        <div className="flex items-center gap-3 sm:gap-5 min-w-0">
          <div
            className="inline-flex items-center p-1 rounded-xl bg-[#12192B] border border-slate-400/20 shrink-0"
            role="group"
            aria-label="Sélecteur d'espace"
          >
            <button
              type="button"
              onClick={onSelectClientMode}
              className={`kg-btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                !isAdminMode
                  ? 'bg-[#2563EB] text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserRound className="w-3.5 h-3.5" />
              <span>Client</span>
            </button>
            <button
              type="button"
              onClick={onSelectAdminMode}
              className={`kg-btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                isAdminMode
                  ? 'bg-[#FF8A00] text-[#0B0F1A] shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onSelectClientMode}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F4F6FA] whitespace-nowrap shrink-0 hover:text-[#FF8A00] transition-colors active:scale-95 cursor-pointer truncate"
          >
            {storeName}
          </button>
        </div>

        {/* Top-right: Mobile Install & Animated Cart Action */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton apkConfig={apkConfig} />
          <button
            type="button"
            onClick={onOpenCart}
            className="kg-btn-primary group inline-flex items-center gap-2 px-4 py-2 text-sm whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <ShoppingBag className="w-4 h-4 transition-transform duration-150 group-hover:-rotate-6" />
            <span>Panier</span>
            <span key={cartCount} className="font-mono-num kg-pop">
              ({cartCount})
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
