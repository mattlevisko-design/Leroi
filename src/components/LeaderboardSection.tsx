import React from 'react';
import { Clock, RefreshCw, Trophy } from 'lucide-react';
import {
  formatMoney,
  getCurrentWeekKey,
  getWeekResetCountdown,
  type LeaderboardEntry,
  type SiteSettings,
} from '../types';
import { PrimeDiamondLogo } from './PrimeDiamondLogo';

interface LeaderboardSectionProps {
  entries: LeaderboardEntry[];
  settings: SiteSettings;
  currentUid?: string;
  loading: boolean;
  onRefresh: () => void;
}

export const LeaderboardSection: React.FC<LeaderboardSectionProps> = ({
  entries,
  settings,
  currentUid,
  loading,
  onRefresh,
}) => {
  const weekKey = getCurrentWeekKey();
  const countdown = getWeekResetCountdown();
  const topThree = entries.slice(0, 3);
  const selfIndex = currentUid ? entries.findIndex((e) => e.userId === currentUid) : -1;
  const selfEntry = selfIndex >= 0 ? entries[selfIndex] : null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-400/15 pb-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#38BDF8] font-medium">
            <span>Tableau des scores · Semaine {weekKey}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-slate-300">
              <Clock className="w-3.5 h-3.5 text-[#FF9500]" />
              <span>Réinitialisation dans {countdown}</span>
            </span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F6FA]">
            Classement Hebdomadaire des Dépenses
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Les joueurs sont classés chaque semaine selon le montant total dépensé sur Leroi Store.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="kg-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualiser</span>
        </button>
      </div>

      {selfEntry && (
        <div className="kg-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 border-[#38BDF8]/40">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-mono-num font-bold text-[#38BDF8]">Votre position : #{selfIndex + 1}</span>
            <span className="text-slate-400">·</span>
            <PrimeDiamondLogo level={selfEntry.primeLevel} size="sm" />
          </div>
          <div className="text-sm">
            <span className="text-slate-400 mr-2">Dépenses cette semaine :</span>
            <span className="font-mono-num font-bold text-[#FF9500]">
              {formatMoney(selfEntry.weeklySpent, settings.currencySymbol)}
            </span>
          </div>
        </div>
      )}

      {/* Top 3 Podium Cards */}
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {topThree.map((entry, idx) => (
            <div
              key={entry.userId}
              className={`kg-card rounded-2xl p-6 ${
                idx === 0 ? 'border-[#FF8A00]/60' : ''
              } space-y-4`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-xs text-[#FF9500] font-semibold">
                  0{idx + 1}. {idx === 0 ? 'Leader de la semaine' : 'Podium'}
                </span>
                <PrimeDiamondLogo level={entry.primeLevel} size="sm" />
              </div>

              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#0B0F1A] border border-slate-400/20 overflow-hidden flex items-center justify-center shrink-0">
                  {entry.avatarUrl ? (
                    <img
                      src={entry.avatarUrl}
                      alt={entry.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Trophy className="w-5 h-5 text-[#FF9500]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-display text-base font-semibold text-[#F4F6FA] truncate">
                    {entry.displayName}
                    {currentUid === entry.userId && ' (Vous)'}
                  </p>
                  <p className="text-xs text-slate-400 font-mono-num">
                    {entry.ordersCount} commande{entry.ordersCount > 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-400/15 flex items-baseline justify-between">
                <span className="text-xs text-slate-400">Dépenses semaine</span>
                <span className="font-mono-num text-xl font-bold text-[#FF9500]">
                  {formatMoney(entry.weeklySpent, settings.currencySymbol)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full Leaderboard Table */}
      <div className="kg-panel rounded-2xl overflow-hidden">
        {entries.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Aucune dépense enregistrée pour la semaine {weekKey}. Effectuez une première commande pour apparaître dans le classement.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-400/15 text-xs text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Rang</th>
                  <th className="py-3.5 px-5 font-medium">Joueur</th>
                  <th className="py-3.5 px-5 font-medium">Statut Prime</th>
                  <th className="py-3.5 px-5 font-medium text-right">Commandes</th>
                  <th className="py-3.5 px-5 font-medium text-right">Dépensé cette semaine</th>
                  <th className="py-3.5 px-5 font-medium text-right">Total cumulé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-400/10 text-sm">
                {entries.map((entry, idx) => {
                  const isSelf = currentUid === entry.userId;
                  return (
                    <tr
                      key={entry.userId}
                      className={isSelf ? 'bg-[#2563EB]/15' : 'hover:bg-white/[0.02]'}
                    >
                      <td className="py-3.5 px-5 font-mono-num font-semibold text-[#F4F6FA]">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#0B0F1A] border border-slate-400/20 overflow-hidden flex items-center justify-center shrink-0">
                            {entry.avatarUrl ? (
                              <img
                                src={entry.avatarUrl}
                                alt={entry.displayName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-xs font-semibold text-[#FF9500]">
                                {entry.displayName.slice(0, 1).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <span className="font-medium text-[#F4F6FA]">
                            {entry.displayName}
                            {isSelf && <span className="text-xs text-[#38BDF8] ml-2">(Vous)</span>}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <PrimeDiamondLogo level={entry.primeLevel} size="sm" />
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono-num text-slate-400">
                        {entry.ordersCount}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono-num font-semibold text-[#FF9500]">
                        {formatMoney(entry.weeklySpent, settings.currencySymbol)}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono-num text-slate-400">
                        {formatMoney(entry.totalSpent, settings.currencySymbol)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
