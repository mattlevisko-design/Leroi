import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  KeyRound,
  LogIn,
  Save,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatMoney,
  type SiteSettings,
  type Tournament,
  type TournamentRegistration,
  type UserProfile,
} from '../types';
import {
  fetchTournamentRegistrations,
  updateTournamentRegistrationIdentity,
} from '../services/storeService';

interface TournamentsSectionProps {
  tournaments: Tournament[];
  myRegistrations: TournamentRegistration[];
  settings: SiteSettings;
  user: User | null;
  profile: UserProfile | null;
  onJoinTournament: (tournament: Tournament) => void;
  onRequireAuth: () => void;
  onRegistrationUpdated: () => Promise<void>;
}

export const TournamentsSection: React.FC<TournamentsSectionProps> = ({
  tournaments,
  myRegistrations,
  settings,
  user,
  profile,
  onJoinTournament,
  onRequireAuth,
  onRegistrationUpdated,
}) => {
  const [expandedRosterId, setExpandedRosterId] = useState<string | null>(null);
  const [rosterMap, setRosterMap] = useState<Record<string, TournamentRegistration[]>>({});
  const [loadingRosterId, setLoadingRosterId] = useState<string | null>(null);

  // Per-tournament identity completion drafts
  const [uidDrafts, setUidDrafts] = useState<Record<string, string>>({});
  const [nameDrafts, setNameDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});

  useEffect(() => {
    const nextUids: Record<string, string> = {};
    const nextNames: Record<string, string> = {};
    for (const reg of myRegistrations) {
      nextUids[reg.tournamentId] = reg.freeFireUid || profile?.freeFireUid || '';
      nextNames[reg.tournamentId] = reg.playerName || '';
    }
    setUidDrafts((prev) => ({ ...nextUids, ...prev }));
    setNameDrafts((prev) => ({ ...nextNames, ...prev }));
  }, [myRegistrations, profile?.freeFireUid]);

  const visibleTournaments = tournaments.filter((t) => t.status !== 'cancelled');

  const toggleRoster = async (tournamentId: string) => {
    if (expandedRosterId === tournamentId) {
      setExpandedRosterId(null);
      return;
    }
    setExpandedRosterId(tournamentId);
    setLoadingRosterId(tournamentId);
    try {
      const list = await fetchTournamentRegistrations(tournamentId);
      setRosterMap((prev) => ({ ...prev, [tournamentId]: list }));
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRosterId(null);
    }
  };

  const handleSaveIdentity = async (e: React.FormEvent, tournamentId: string) => {
    e.preventDefault();
    if (!user) return;
    const ffUid = uidDrafts[tournamentId] ?? '';
    const playerName = nameDrafts[tournamentId] ?? '';
    setSavingId(tournamentId);
    setFeedbackMap((prev) => ({ ...prev, [tournamentId]: '' }));
    try {
      await updateTournamentRegistrationIdentity({
        tournamentId,
        userId: user.uid,
        freeFireUid: ffUid,
        playerName,
      });
      await onRegistrationUpdated();
      if (expandedRosterId === tournamentId) {
        const refreshed = await fetchTournamentRegistrations(tournamentId);
        setRosterMap((prev) => ({ ...prev, [tournamentId]: refreshed }));
      }
      setFeedbackMap((prev) => ({
        ...prev,
        [tournamentId]: 'ID Free Fire et nom exact confirmés pour ce Samedi.',
      }));
    } catch (err) {
      setFeedbackMap((prev) => ({
        ...prev,
        [tournamentId]: err instanceof Error ? err.message : 'Erreur lors de la mise à jour.',
      }));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-slate-400/15 pb-6 space-y-2">
        <p className="text-xs text-[#FF9500] font-semibold inline-flex items-center gap-1.5">
          <Swords className="w-3.5 h-3.5" />
          <span>Événements du Samedi · Cannette & Cagnotte</span>
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F6FA]">
          Tournois Free Fire
        </h2>
        <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
          Chaque joueur paie sa participation pour remplir la cannette du tournoi. Dès que la cannette est pleine, le tournoi est confirmé pour le Samedi. Une fois votre place payée, vous êtes déjà inscrit : indiquez simplement votre ID et votre nom exact Free Fire.
        </p>
      </div>

      {visibleTournaments.length === 0 ? (
        <div className="kg-panel rounded-2xl p-10 text-center text-sm text-slate-400">
          Aucun tournoi programmé pour le moment. Revenez très vite pour le prochain Samedi.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visibleTournaments.map((t) => {
            const myReg = myRegistrations.find((r) => r.tournamentId === t.id);
            const potPercent = Math.min(
              100,
              Math.round((t.currentPot / Math.max(1, t.targetPot)) * 100)
            );
            const isFull = t.status === 'full_saturday' || t.participantsCount >= t.maxParticipants || potPercent >= 100;
            const statusText =
              t.status === 'completed'
                ? 'Tournoi terminé'
                : isFull
                ? 'Cannette remplie · Samedi confirmé'
                : 'Cannette en cours de remplissage';
            const roster = rosterMap[t.id] || [];

            return (
              <article
                key={t.id}
                className="kg-panel rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="p-6 space-y-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className="text-[#38BDF8] font-semibold">{t.mode}</span>
                          <span aria-hidden="true">·</span>
                          <span className={isFull ? 'text-[#FF9500] font-semibold' : ''}>
                            {statusText}
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-bold text-[#F4F6FA]">
                          {t.title}
                        </h3>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[11px] text-slate-400">Participation</p>
                        <p className="font-mono-num text-lg font-bold text-[#FF9500]">
                          {formatMoney(t.entryFee, settings.currencySymbol)}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-slate-300 leading-relaxed">{t.description}</p>

                    {/* Visual Cannette (Prize Pot) Meter */}
                    <div className="bg-[#0B0F1A] border border-slate-400/15 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          {/* Custom Cannette / Energy Vessel SVG */}
                          <svg
                            width="34"
                            height="48"
                            viewBox="0 0 34 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="shrink-0"
                          >
                            <rect
                              x="4"
                              y="6"
                              width="26"
                              height="38"
                              rx="5"
                              fill="#12192B"
                              stroke={isFull ? '#FF9500' : '#38BDF8'}
                              strokeWidth="1.6"
                            />
                            <rect x="8" y="2" width="18" height="4" rx="1.5" fill="#94A3B8" />
                            <clipPath id={`canClip-${t.id}`}>
                              <rect x="5" y="7" width="24" height="36" rx="4" />
                            </clipPath>
                            <g clipPath={`url(#canClip-${t.id})`}>
                              <rect
                                x="5"
                                y={43 - Math.round((36 * potPercent) / 100)}
                                width="24"
                                height={Math.round((36 * potPercent) / 100)}
                                fill={isFull ? '#FF8A00' : '#2563EB'}
                              />
                            </g>
                          </svg>

                          <div>
                            <p className="text-xs text-slate-400">Cannette du tournoi</p>
                            <p className="font-mono-num text-base font-bold text-[#F4F6FA]">
                              {formatMoney(t.currentPot, settings.currencySymbol)}{' '}
                              <span className="text-xs font-normal text-slate-400">
                                / {formatMoney(t.targetPot, settings.currencySymbol)}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-mono-num text-lg font-bold text-[#38BDF8]">
                            {potPercent}%
                          </span>
                          <p className="text-[11px] text-slate-400 font-mono-num">
                            {t.participantsCount}/{t.maxParticipants} joueurs
                          </p>
                        </div>
                      </div>

                      <div className="h-2.5 w-full rounded-full bg-[#12192B] overflow-hidden border border-slate-400/15">
                        <div
                          className={`h-full transition-all duration-300 ${
                            isFull
                              ? 'bg-gradient-to-r from-[#FF6B00] to-[#FDE68A]'
                              : 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8]'
                          }`}
                          style={{ width: `${potPercent}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-1">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#FF9500]" />
                          <span>{t.saturdayLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#FF9500] font-semibold">
                          <Trophy className="w-3.5 h-3.5" />
                          <span>
                            1er : {formatMoney(t.prizeFirst, settings.currencySymbol)}
                            {t.prizeSecond > 0 ? ` · 2e : ${formatMoney(t.prizeSecond, settings.currencySymbol)}` : ''}
                            {t.prizeThird > 0 ? ` · 3e : ${formatMoney(t.prizeThird, settings.currencySymbol)}` : ''}
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Registered Player Section: Already Inscribed -> Complete ID & Exact Name */}
                    {myReg ? (
                      <div className="bg-[#0B0F1A] border border-[#38BDF8]/40 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>
                              Place #{myReg.slotNumber} confirmée — Vous êtes déjà inscrit !
                            </span>
                          </div>
                          <span className="text-[11px] font-mono-num text-[#FF9500]">
                            {myReg.detailsCompleted ? 'Profil prêt' : 'ID & Nom à compléter'}
                          </span>
                        </div>

                        {t.roomId && (
                          <div className="p-3 rounded-lg bg-[#12192B] border border-[#FF8A00]/40 text-xs space-y-1">
                            <p className="font-semibold text-[#FF9500] inline-flex items-center gap-1.5">
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>Accès Salle du Samedi</span>
                            </p>
                            <p className="font-mono-num text-[#F4F6FA]">
                              ID Salle : {t.roomId} {t.roomPassword ? `· Code : ${t.roomPassword}` : ''}
                            </p>
                          </div>
                        )}

                        <form
                          onSubmit={(e) => handleSaveIdentity(e, t.id)}
                          className="space-y-3 pt-1"
                        >
                          <p className="text-xs text-slate-300">
                            Renseignez ou corrigez votre ID Free Fire et votre nom exact en jeu pour le match de Samedi :
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">
                                ID Free Fire (UID)
                              </label>
                              <input
                                type="text"
                                required
                                minLength={4}
                                maxLength={32}
                                value={uidDrafts[t.id] ?? ''}
                                onChange={(e) =>
                                  setUidDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                                }
                                placeholder="Ex: 1849203941"
                                className="w-full px-3 py-2 rounded-lg bg-[#12192B] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-slate-400 mb-1">
                                Nom exact Free Fire
                              </label>
                              <input
                                type="text"
                                required
                                minLength={2}
                                maxLength={60}
                                value={nameDrafts[t.id] ?? ''}
                                onChange={(e) =>
                                  setNameDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                                }
                                placeholder="Votre pseudo exact en jeu"
                                className="w-full px-3 py-2 rounded-lg bg-[#12192B] border border-slate-400/20 text-xs text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                              />
                            </div>
                          </div>

                          {feedbackMap[t.id] && (
                            <p className="text-xs text-[#FF9500]">{feedbackMap[t.id]}</p>
                          )}

                          <button
                            type="submit"
                            disabled={savingId === t.id}
                            className="kg-btn-blue inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer disabled:opacity-50"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>
                              {savingId === t.id
                                ? 'Enregistrement...'
                                : myReg.detailsCompleted
                                ? 'Mettre à jour ID & Nom'
                                : 'Valider mon ID et mon nom'}
                            </span>
                          </button>
                        </form>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="px-6 py-4 border-t border-slate-400/15 bg-[#0B0F1A]/60 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void toggleRoster(t.id)}
                    className="kg-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>
                      {expandedRosterId === t.id
                        ? 'Masquer les inscrits'
                        : `Voir les inscrits (${t.participantsCount})`}
                    </span>
                  </button>

                  {!myReg && t.status === 'open' && !isFull && (
                    user ? (
                      <button
                        type="button"
                        onClick={() => onJoinTournament(t)}
                        className="kg-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs whitespace-nowrap cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5" />
                        <span>Payer ma place ({formatMoney(t.entryFee, settings.currencySymbol)})</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onRequireAuth}
                        className="kg-btn-blue inline-flex items-center gap-2 px-4 py-2.5 text-xs whitespace-nowrap cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Connexion Google pour participer</span>
                      </button>
                    )
                  )}
                </div>

                {/* Expanded Participants Roster */}
                {expandedRosterId === t.id && (
                  <div className="px-6 py-4 border-t border-slate-400/15 bg-[#0B0F1A] space-y-2.5">
                    <p className="text-xs font-semibold text-slate-300">
                      Joueurs inscrits ({roster.length})
                    </p>
                    {loadingRosterId === t.id ? (
                      <p className="text-xs text-slate-400">Chargement des participants...</p>
                    ) : roster.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Aucun joueur inscrit en ligne pour le moment. Soyez le premier !
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-400/10 text-xs">
                        {roster.map((reg) => (
                          <div key={reg.id} className="py-2 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-mono-num text-[#FF9500] font-semibold">
                                #{reg.slotNumber}
                              </span>
                              <span className="text-[#F4F6FA] font-medium truncate">
                                {reg.playerName || reg.userDisplayName}
                              </span>
                            </div>
                            <span className="font-mono-num text-[#38BDF8] shrink-0">
                              {reg.freeFireUid || 'ID à compléter'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
