import React, { useEffect, useState } from 'react';
import { Check, Crown, Pencil, Sparkles, Ticket, Trash2, Upload } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatMoney,
  type PrimePass,
  type PrimePassClaim,
  type PrimePassRarity,
  type PrimePassRewardType,
  type PrimeShopConfig,
  type SiteSettings,
} from '../types';
import {
  adminGrantDiscountTicket,
  deletePrimePass,
  fetchAllPrimePassClaimsForAdmin,
  savePrimePass,
  savePrimeShopConfig,
  updatePrimePassClaimAdmin,
  uploadImageFile,
} from '../services/storeService';

interface AdminPrimeShopTabProps {
  user: User;
  settings: SiteSettings;
  primeShopConfig: PrimeShopConfig;
  primePasses: PrimePass[];
  onFeedback: (msg: string) => void;
}

export const AdminPrimeShopTab: React.FC<AdminPrimeShopTabProps> = ({
  user,
  settings,
  primeShopConfig,
  primePasses,
  onFeedback,
}) => {
  // Config form
  const [configForm, setConfigForm] = useState<PrimeShopConfig>(primeShopConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  // Pass creation/edit form
  const [editingPassId, setEditingPassId] = useState<string | undefined>(undefined);
  const [passTitle, setPassTitle] = useState('');
  const [passDesc, setPassDesc] = useState('');
  const [rewardType, setRewardType] = useState<PrimePassRewardType>('diamants_bonus');
  const [rewardValue, setRewardValue] = useState('');
  const [ticketPct, setTicketPct] = useState(20);
  const [rarity, setRarity] = useState<PrimePassRarity>('Épique');
  const [minPrimeLevel, setMinPrimeLevel] = useState<2 | 3>(2);
  const [dropWeight, setDropWeight] = useState(25);
  const [stock, setStock] = useState(-1);
  const [imageUrl, setImageUrl] = useState('/src/assets/images/pack_diamonds_cyber_1796590825581.jpg');
  const [active, setActive] = useState(true);
  const [uploading, setUploading] = useState(false);

  // Grant 2-use ticket form
  const [ticketTarget, setTicketTarget] = useState('');
  const [ticketCode, setTicketCode] = useState('VIP-2X');
  const [ticketLabel, setTicketLabel] = useState('Ticket Cadeau Leroi (-15%)');
  const [ticketDiscount, setTicketDiscount] = useState(15);
  const [grantingTicket, setGrantingTicket] = useState(false);

  // Claims management
  const [claims, setClaims] = useState<PrimePassClaim[]>([]);
  const [claimNotes, setClaimNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    setConfigForm(primeShopConfig);
  }, [primeShopConfig]);

  const loadClaims = async () => {
    try {
      const list = await fetchAllPrimePassClaimsForAdmin();
      setClaims(list);
      const nextNotes: Record<string, string> = {};
      for (const c of list) {
        nextNotes[c.id] = c.adminDeliveryNote || '';
      }
      setClaimNotes(nextNotes);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    void loadClaims();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    onFeedback('');
    try {
      await savePrimeShopConfig(configForm, user.uid);
      onFeedback('Paramètres de la Boutique Prime 2 & 3 mis à jour.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erreur configuration Prime Shop.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSavePass = async (e: React.FormEvent) => {
    e.preventDefault();
    onFeedback('');
    try {
      await savePrimePass(
        {
          title: passTitle,
          description: passDesc,
          rewardType,
          rewardValue,
          discountTicketPercent: rewardType === 'ticket_reduction' ? ticketPct : 0,
          rarity,
          minPrimeLevel,
          dropWeight,
          stock,
          imageUrl,
          active,
        },
        editingPassId
      );
      setEditingPassId(undefined);
      setPassTitle('');
      setPassDesc('');
      setRewardValue('');
      onFeedback('Pass Admin Spécial enregistré dans le tirage aléatoire.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Erreur sauvegarde Pass Admin.');
    }
  };

  const handleGrantTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setGrantingTicket(true);
    onFeedback('');
    try {
      await adminGrantDiscountTicket({
        targetEmailOrUid: ticketTarget,
        label: ticketLabel,
        discountPercent: ticketDiscount,
        code: ticketCode,
      });
      setTicketTarget('');
      onFeedback('Ticket de réduction à 2 usages attribué au joueur.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : "Impossible d'attribuer le ticket.");
    } finally {
      setGrantingTicket(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Config + 2-use ticket grant */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveConfig} className="kg-panel rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F6FA] inline-flex items-center gap-2">
            <Crown className="w-4 h-4 text-[#FF9500]" />
            <span>Configuration Boutique Prime 2 & 3</span>
          </h3>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Titre de la boutique VIP</label>
            <input
              type="text"
              required
              maxLength={100}
              value={configForm.title}
              onChange={(e) => setConfigForm({ ...configForm, title: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Sous-titre</label>
            <textarea
              rows={2}
              maxLength={300}
              value={configForm.subtitle}
              onChange={(e) => setConfigForm({ ...configForm, subtitle: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Prix tirage Prime 2 ({settings.currencySymbol} · 0 = offert)
              </label>
              <input
                type="number"
                min={0}
                value={configForm.prime2DrawPrice}
                onChange={(e) => setConfigForm({ ...configForm, prime2DrawPrice: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Prix tirage Prime 3 ({settings.currencySymbol} · 0 = offert)
              </label>
              <input
                type="number"
                min={0}
                value={configForm.prime3DrawPrice}
                onChange={(e) => setConfigForm({ ...configForm, prime3DrawPrice: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#FF9500]"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#F4F6FA] cursor-pointer">
            <input
              type="checkbox"
              checked={configForm.enabled}
              onChange={(e) => setConfigForm({ ...configForm, enabled: e.target.checked })}
              className="accent-[#FF8A00]"
            />
            <span>Boutique Prime 2 & 3 ouverte aux membres</span>
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingConfig}
              className="kg-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{savingConfig ? 'Sauvegarde...' : 'Enregistrer la config'}</span>
            </button>
          </div>
        </form>

        <form onSubmit={handleGrantTicket} className="kg-panel rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F6FA] inline-flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#38BDF8]" />
            <span>Offrir un Ticket de Réduction (2 usages)</span>
          </h3>
          <p className="text-xs text-slate-400">
            Remplace les anciennes réductions permanentes : envoyez un ticket valable pour 2 commandes à un joueur.
          </p>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Email Google ou UID Free Fire du joueur</label>
            <input
              type="text"
              required
              value={ticketTarget}
              onChange={(e) => setTicketTarget(e.target.value)}
              placeholder="Ex: joueur@gmail.com ou 1849203941"
              className="w-full px-3.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Code du ticket</label>
              <input
                type="text"
                required
                maxLength={32}
                value={ticketCode}
                onChange={(e) => setTicketCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#FF9500]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Réduction (%)</label>
              <input
                type="number"
                min={1}
                max={50}
                value={ticketDiscount}
                onChange={(e) => setTicketDiscount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Libellé affiché au joueur</label>
            <input
              type="text"
              required
              maxLength={80}
              value={ticketLabel}
              onChange={(e) => setTicketLabel(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={grantingTicket}
              className="kg-btn-blue px-5 py-2.5 text-sm cursor-pointer disabled:opacity-50"
            >
              {grantingTicket ? 'Envoi...' : 'Envoyer le ticket (2 usages)'}
            </button>
          </div>
        </form>
      </div>

      {/* Prepare / Edit Special Random Admin Passes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSavePass}
          className="lg:col-span-5 kg-panel rounded-2xl p-6 space-y-4 h-fit"
        >
          <h3 className="font-display text-lg font-semibold text-[#F4F6FA] inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#FF9500]" />
            <span>
              {editingPassId ? 'Modifier le Pass Admin Spécial' : 'Préparer un Pass Admin Aléatoire'}
            </span>
          </h3>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Nom du Pass Admin</label>
            <input
              type="text"
              required
              maxLength={100}
              value={passTitle}
              onChange={(e) => setPassTitle(e.target.value)}
              placeholder="Ex: Pass Coffre 1 060 Diamants"
              className="w-full px-3.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Type de récompense</label>
              <select
                value={rewardType}
                onChange={(e) => setRewardType(e.target.value as PrimePassRewardType)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA]"
              >
                <option value="diamants_bonus">Diamants bonus</option>
                <option value="ticket_reduction">Ticket réduction (2 usages)</option>
                <option value="acces_tournoi">Accès Tournoi Samedi</option>
                <option value="code_cadeau">Code Cadeau</option>
                <option value="pass_vip">Pass VIP Spécial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Rareté</label>
              <select
                value={rarity}
                onChange={(e) => setRarity(e.target.value as PrimePassRarity)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA]"
              >
                <option value="Rare">Rare</option>
                <option value="Épique">Épique</option>
                <option value="Légendaire">Légendaire</option>
                <option value="Mythique">Mythique</option>
              </select>
            </div>
          </div>

          {rewardType === 'ticket_reduction' && (
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Pourcentage du ticket généré (1–50%)
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={ticketPct}
                onChange={(e) => setTicketPct(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#FF9500]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-300 mb-1">Contenu / Avantage préparé</label>
            <input
              type="text"
              required
              maxLength={160}
              value={rewardValue}
              onChange={(e) => setRewardValue(e.target.value)}
              placeholder="Ex: 520 Diamants livrés sur votre UID"
              className="w-full px-3.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Rang min.</label>
              <select
                value={minPrimeLevel}
                onChange={(e) => setMinPrimeLevel(Number(e.target.value) === 3 ? 3 : 2)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA]"
              >
                <option value={2}>Prime 2+</option>
                <option value={3}>Prime 3</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Poids (1–100)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={dropWeight}
                onChange={(e) => setDropWeight(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Stock (-1 ∞)</label>
              <input
                type="number"
                min={-1}
                value={stock}
                onChange={(e) => setStock(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Description</label>
            <textarea
              rows={2}
              maxLength={400}
              value={passDesc}
              onChange={(e) => setPassDesc(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-slate-300">Illustration</label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={500}
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA]"
              />
              <label className="kg-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#FF9500]" />
                <span>{uploading ? '...' : 'Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploading(true);
                    try {
                      setImageUrl(await uploadImageFile(f));
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#F4F6FA] cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-[#FF8A00]"
            />
            <span>Actif dans le tirage aléatoire</span>
          </label>

          <div className="flex gap-2">
            {editingPassId && (
              <button
                type="button"
                onClick={() => {
                  setEditingPassId(undefined);
                  setPassTitle('');
                  setPassDesc('');
                  setRewardValue('');
                }}
                className="kg-btn-tactile px-4 py-2 rounded-xl border border-slate-400/20 text-xs text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
            )}
            <button type="submit" className="kg-btn-primary px-5 py-2.5 text-sm cursor-pointer">
              {editingPassId ? 'Mettre à jour' : 'Ajouter le Pass'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {primePasses.map((p) => (
            <div key={p.id} className="kg-panel rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src={p.imageUrl}
                  alt={p.title}
                  referrerPolicy="no-referrer"
                  className="w-14 h-12 rounded-xl object-cover border border-slate-400/20 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">
                    <span className="text-[#FF9500] font-semibold">{p.rarity}</span> · Prime{' '}
                    {p.minPrimeLevel}+ · Poids {p.dropWeight} ·{' '}
                    {p.stock === -1 ? 'Stock ∞' : `${p.stock} rest.`}
                  </p>
                  <h4 className="font-display text-sm font-semibold text-[#F4F6FA] truncate">
                    {p.title}
                  </h4>
                  <p className="text-xs text-slate-400 truncate">{p.rewardValue}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPassId(p.id);
                    setPassTitle(p.title);
                    setPassDesc(p.description);
                    setRewardType(p.rewardType);
                    setRewardValue(p.rewardValue);
                    setTicketPct(p.discountTicketPercent);
                    setRarity(p.rarity);
                    setMinPrimeLevel(p.minPrimeLevel);
                    setDropWeight(p.dropWeight);
                    setStock(p.stock);
                    setImageUrl(p.imageUrl);
                    setActive(p.active);
                  }}
                  className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-400 hover:text-white cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void deletePrimePass(p.id)}
                  className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-400 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Claims to deliver */}
      <div className="kg-panel rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-[#F4F6FA]">
          Pass Admin obtenus par les membres Prime 2 & 3 ({claims.length})
        </h3>
        {claims.length === 0 ? (
          <p className="text-xs text-slate-400">Aucun tirage enregistré pour le moment.</p>
        ) : (
          <div className="divide-y divide-slate-400/10 space-y-3">
            {claims.map((c) => (
              <div key={c.id} className="pt-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <p className="text-sm font-semibold text-[#F4F6FA]">
                    {c.passTitle} <span className="text-[#FF9500]">({c.rarity})</span>
                  </p>
                  <p className="text-slate-400">
                    Joueur : {c.userName} (Prime {c.primeLevel}) · UID : {c.freeFireUid || 'Non renseigné'} ·{' '}
                    {formatMoney(c.paidAmount, settings.currencySymbol)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={300}
                    value={claimNotes[c.id] ?? ''}
                    onChange={(e) => setClaimNotes((p) => ({ ...p, [c.id]: e.target.value }))}
                    placeholder="Code secret ou note de livraison..."
                    className="px-3 py-1.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA] min-w-[210px]"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await updatePrimePassClaimAdmin(c.id, 'delivered', claimNotes[c.id] ?? '');
                      await loadClaims();
                      onFeedback('Pass Admin marqué comme livré.');
                    }}
                    className="kg-btn-blue px-3 py-1.5 text-xs cursor-pointer"
                  >
                    {c.status === 'delivered' ? 'Mettre à jour' : 'Marquer livré'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
