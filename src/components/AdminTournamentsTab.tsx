import React, { useState } from 'react';
import { Pencil, Swords, Trash2, Users } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatMoney,
  type SiteSettings,
  type Tournament,
  type TournamentMode,
  type TournamentRegistration,
  type TournamentStatus,
} from '../types';
import {
  deleteTournament,
  fetchTournamentRegistrations,
  saveTournament,
} from '../services/storeService';

interface AdminTournamentsTabProps {
  user: User;
  settings: SiteSettings;
  tournaments: Tournament[];
  onFeedback: (msg: string) => void;
}

export const AdminTournamentsTab: React.FC<AdminTournamentsTabProps> = ({
  user,
  settings,
  tournaments,
  onFeedback,
}) => {
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<TournamentMode>('Squad');
  const [entryFee, setEntryFee] = useState(1000);
  const [targetPot, setTargetPot] = useState(20000);
  const [currentPot, setCurrentPot] = useState(0);
  const [maxParticipants, setMaxParticipants] = useState(20);
  const [participantsCount, setParticipantsCount] = useState(0);
  const [prizeFirst, setPrizeFirst] = useState(10000);
  const [prizeSecond, setPrizeSecond] = useState(5000);
  const [prizeThird, setPrizeThird] = useState(2500);
  const [saturdayLabel, setSaturdayLabel] = useState('Samedi dès cannette remplie · 20h00');
  const [roomId, setRoomId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [status, setStatus] = useState<TournamentStatus>('open');
  const [saving, setSaving] = useState(false);

  const [rosterByTour, setRosterByTour] = useState<Record<string, TournamentRegistration[]>>({});
  const [openRosterId, setOpenRosterId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(undefined);
    setTitle('');
    setDescription('');
    setMode('Squad');
    setEntryFee(1000);
    setTargetPot(20000);
    setCurrentPot(0);
    setMaxParticipants(20);
    setParticipantsCount(0);
    setPrizeFirst(10000);
    setPrizeSecond(5000);
    setPrizeThird(2500);
    setSaturdayLabel('Samedi dès cannette remplie · 20h00');
    setRoomId('');
    setRoomPassword('');
    setStatus('open');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    onFeedback('');
    try {
      await saveTournament(
        {
          title,
          description,
          mode,
          entryFee,
          targetPot,
          currentPot,
          maxParticipants,
          participantsCount,
          prizeFirst,
          prizeSecond,
          prizeThird,
          saturdayLabel,
          roomId,
          roomPassword,
          status,
          imageUrl: '/src/assets/images/hero_leroi_store_1796589570568.jpg',
        },
        user.uid,
        editingId
      );
      resetForm();
      onFeedback('Tournoi et prix de la cagnotte enregistrés.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde du tournoi.');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadRoster = async (tournamentId: string) => {
    if (openRosterId === tournamentId) {
      setOpenRosterId(null);
      return;
    }
    setOpenRosterId(tournamentId);
    try {
      const list = await fetchTournamentRegistrations(tournamentId);
      setRosterByTour((prev) => ({ ...prev, [tournamentId]: list }));
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erreur chargement inscrits.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <form
        onSubmit={handleSave}
        className="lg:col-span-5 kg-panel rounded-2xl p-6 space-y-4 h-fit"
      >
        <h3 className="font-display text-lg font-semibold text-[#F4F6FA] inline-flex items-center gap-2">
          <Swords className="w-4 h-4 text-[#FF9500]" />
          <span>{editingId ? 'Modifier le tournoi' : 'Organiser un tournoi du Samedi'}</span>
        </h3>

        <div>
          <label className="block text-xs text-slate-300 mb-1">Titre du tournoi</label>
          <input
            type="text"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex: Leroi Cup Samedi · Squad Bermuda"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as TournamentMode)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
            >
              <option value="Solo">Solo</option>
              <option value="Duo">Duo</option>
              <option value="Squad">Squad</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Statut</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TournamentStatus)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
            >
              <option value="open">Ouvert (Cannette)</option>
              <option value="full_saturday">Cannette pleine (Samedi)</option>
              <option value="completed">Terminé</option>
              <option value="cancelled">Annulé</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-300 mb-1">
              Participation / joueur ({settings.currencySymbol})
            </label>
            <input
              type="number"
              min={100}
              value={entryFee}
              onChange={(e) => setEntryFee(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">
              Objectif cannette ({settings.currencySymbol})
            </label>
            <input
              type="number"
              min={100}
              value={targetPot}
              onChange={(e) => setTargetPot(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#FF9500]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Joueurs max</label>
            <input
              type="number"
              min={2}
              max={500}
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">
              Cannette actuelle ({settings.currencySymbol})
            </label>
            <input
              type="number"
              min={0}
              value={currentPot}
              onChange={(e) => setCurrentPot(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#38BDF8]"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-400/15 space-y-2">
          <p className="text-xs font-semibold text-[#FF9500]">
            Prix de la cagnotte ({settings.currencySymbol})
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">1er Prix</label>
              <input
                type="number"
                min={0}
                value={prizeFirst}
                onChange={(e) => setPrizeFirst(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">2e Prix</label>
              <input
                type="number"
                min={0}
                value={prizeSecond}
                onChange={(e) => setPrizeSecond(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">3e Prix</label>
              <input
                type="number"
                min={0}
                value={prizeThird}
                onChange={(e) => setPrizeThird(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA]"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">Horaire / Jour (Samedi)</label>
          <input
            type="text"
            maxLength={80}
            value={saturdayLabel}
            onChange={(e) => setSaturdayLabel(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-300 mb-1">ID Salle FF (optionnel)</label>
            <input
              type="text"
              maxLength={64}
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="Publié le samedi"
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Code Salle (optionnel)</label>
            <input
              type="text"
              maxLength={64}
              value={roomPassword}
              onChange={(e) => setRoomPassword(e.target.value)}
              placeholder="Mot de passe"
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">Règlement / Description</label>
          <textarea
            rows={3}
            maxLength={600}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Règles du match, format et récompenses..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
          />
        </div>

        <div className="flex gap-2">
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="kg-btn-tactile px-4 py-2 rounded-xl border border-slate-400/20 text-xs text-slate-300 cursor-pointer"
            >
              Annuler
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="kg-btn-primary px-5 py-2.5 text-sm cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Enregistrement...' : editingId ? 'Mettre à jour' : 'Publier le tournoi'}
          </button>
        </div>
      </form>

      <div className="lg:col-span-7 space-y-4">
        {tournaments.map((t) => {
          const pct = Math.min(100, Math.round((t.currentPot / Math.max(1, t.targetPot)) * 100));
          const roster = rosterByTour[t.id] || [];
          return (
            <div key={t.id} className="kg-panel rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-slate-400">
                    <span className="text-[#38BDF8] font-semibold">{t.mode}</span> · {t.status} ·{' '}
                    <span className="font-mono-num">{t.participantsCount}/{t.maxParticipants} joueurs</span>
                  </p>
                  <h4 className="font-display text-base font-semibold text-[#F4F6FA] truncate">
                    {t.title}
                  </h4>
                  <p className="font-mono-num text-xs text-[#FF9500]">
                    Cannette : {formatMoney(t.currentPot, settings.currencySymbol)} /{' '}
                    {formatMoney(t.targetPot, settings.currencySymbol)} ({pct}%) · Entrée :{' '}
                    {formatMoney(t.entryFee, settings.currencySymbol)}
                  </p>
                  <p className="text-xs text-slate-400 font-mono-num">
                    Cagnotte : 1er {formatMoney(t.prizeFirst, settings.currencySymbol)} · 2e{' '}
                    {formatMoney(t.prizeSecond, settings.currencySymbol)} · 3e{' '}
                    {formatMoney(t.prizeThird, settings.currencySymbol)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleLoadRoster(t.id)}
                    className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-[#38BDF8] hover:text-white cursor-pointer"
                    title="Voir les joueurs inscrits"
                  >
                    <Users className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(t.id);
                      setTitle(t.title);
                      setDescription(t.description);
                      setMode(t.mode);
                      setEntryFee(t.entryFee);
                      setTargetPot(t.targetPot);
                      setCurrentPot(t.currentPot);
                      setMaxParticipants(t.maxParticipants);
                      setParticipantsCount(t.participantsCount);
                      setPrizeFirst(t.prizeFirst);
                      setPrizeSecond(t.prizeSecond);
                      setPrizeThird(t.prizeThird);
                      setSaturdayLabel(t.saturdayLabel);
                      setRoomId(t.roomId);
                      setRoomPassword(t.roomPassword);
                      setStatus(t.status);
                    }}
                    className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-400 hover:text-white cursor-pointer"
                    title="Modifier"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteTournament(t.id)}
                    className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-400 hover:text-red-400 cursor-pointer"
                    title="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {openRosterId === t.id && (
                <div className="pt-3 border-t border-slate-400/15 space-y-2">
                  <p className="text-xs font-semibold text-slate-300">
                    Joueurs inscrits avec ID & Nom ({roster.length})
                  </p>
                  {roster.length === 0 ? (
                    <p className="text-xs text-slate-400">Aucune inscription enregistrée.</p>
                  ) : (
                    <div className="divide-y divide-slate-400/10 text-xs">
                      {roster.map((r) => (
                        <div key={r.id} className="py-1.5 flex items-center justify-between gap-3">
                          <span className="text-[#F4F6FA]">
                            #{r.slotNumber} · {r.playerName || `${r.userDisplayName} (Nom à confirmer)`}
                          </span>
                          <span className="font-mono-num text-[#38BDF8]">
                            UID : {r.freeFireUid || 'À compléter'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
