import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Lock,
  LogIn,
  Sparkles,
  Ticket,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatMoney,
  type PrimePass,
  type PrimePassClaim,
  type PrimeShopConfig,
  type SiteSettings,
  type UserProfile,
} from '../types';
import {
  claimFreeRandomPrimePass,
  fetchUserPrimePassClaims,
} from '../services/storeService';
import { PrimeDiamondLogo } from './PrimeDiamondLogo';

interface PrimeShopSectionProps {
  config: PrimeShopConfig;
  passes: PrimePass[];
  settings: SiteSettings;
  user: User | null;
  profile: UserProfile | null;
  onRequireAuth: () => void;
  onAddDrawToCart: (drawPrice: number, primeLevel: 2 | 3) => void;
  onClaimCompleted: () => Promise<void>;
}

const RARITY_STYLES: Record<PrimePass['rarity'], string> = {
  Rare: 'text-[#38BDF8]',
  Épique: 'text-indigo-300',
  Légendaire: 'text-[#FF9500]',
  Mythique: 'text-amber-300',
};

export const PrimeShopSection: React.FC<PrimeShopSectionProps> = ({
  config,
  passes,
  settings,
  user,
  profile,
  onRequireAuth,
  onAddDrawToCart,
  onClaimCompleted,
}) => {
  const [claims, setClaims] = useState<PrimePassClaim[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [lastWon, setLastWon] = useState<PrimePassClaim | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      setClaims([]);
      return;
    }
    fetchUserPrimePassClaims(user.uid).then(setClaims).catch(console.error);
  }, [user, profile?.ordersCount]);

  const userLevel = profile?.primeLevel || 0;
  const isEligible = userLevel >= 2;
  const drawPrice = userLevel >= 3 ? config.prime3DrawPrice : config.prime2DrawPrice;
  const activePasses = passes.filter((p) => p.active);
  const eligiblePasses = activePasses.filter(
    (p) => p.minPrimeLevel <= Math.max(2, userLevel) && (p.stock === -1 || p.stock > 0)
  );
  const totalWeight = eligiblePasses.reduce((sum, p) => sum + Math.max(1, p.dropWeight), 0);

  const handleDrawClick = async () => {
    if (!user || !profile) {
      onRequireAuth();
      return;
    }
    if (!isEligible) return;
    setError('');

    if (drawPrice > 0) {
      onAddDrawToCart(drawPrice, userLevel === 3 ? 3 : 2);
      return;
    }

    setDrawing(true);
    try {
      const claim = await claimFreeRandomPrimePass({ user, profile, passes: activePasses });
      setLastWon(claim);
      const updatedClaims = await fetchUserPrimePassClaims(user.uid);
      setClaims(updatedClaims);
      await onClaimCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du tirage aléatoire.');
    } finally {
      setDrawing(false);
    }
  };

  const remainingToPrime2 = Math.max(0, settings.prime2Threshold - (profile?.totalSpent || 0));

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-slate-400/15 pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs text-[#FF9500] font-semibold inline-flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5" />
            <span>Accès Exclusif Membres Prime 2 & Prime 3</span>
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F6FA]">
            {config.title}
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">{config.subtitle}</p>
        </div>

        <div className="kg-panel rounded-2xl p-4 flex items-center gap-4 shrink-0">
          <PrimeDiamondLogo level={userLevel} size="md" />
          <div className="text-xs">
            <p className="text-slate-400">Votre statut boutique VIP</p>
            <p className={isEligible ? 'text-[#38BDF8] font-semibold' : 'text-slate-300 font-semibold'}>
              {isEligible ? `Accès Prime ${userLevel} autorisé` : 'Réservé Prime 2 & 3'}
            </p>
          </div>
        </div>
      </div>

      {/* Draw Action Card */}
      <div className="kg-panel rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
            <Sparkles className="w-4 h-4 text-[#FF9500]" />
            <span>Tirage Aléatoire de Pass Admin Spécial</span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F4F6FA]">
            Tentez de gagner l’un des {eligiblePasses.length} Pass Admin préparés
          </h3>
          <p className="text-sm text-slate-400">
            Tarif Prime 2 :{' '}
            <span className="font-mono-num text-[#F4F6FA] font-semibold">
              {config.prime2DrawPrice === 0 ? 'Offert' : formatMoney(config.prime2DrawPrice, settings.currencySymbol)}
            </span>{' '}
            · Tarif Prime 3 :{' '}
            <span className="font-mono-num text-[#FF9500] font-semibold">
              {config.prime3DrawPrice === 0 ? 'Offert' : formatMoney(config.prime3DrawPrice, settings.currencySymbol)}
            </span>
          </p>
          {!isEligible && user && (
            <p className="text-xs text-[#FF9500]">
              Il vous reste{' '}
              <span className="font-mono-num font-semibold">
                {formatMoney(remainingToPrime2, settings.currencySymbol)}
              </span>{' '}
              d’achats pour débloquer Prime 2 et accéder aux Pass Admin.
            </p>
          )}
        </div>

        <div className="shrink-0 w-full lg:w-auto">
          {!config.enabled ? (
            <div className="px-4 py-3 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-slate-400 text-center">
              Boutique temporairement fermée par l’administration
            </div>
          ) : !user ? (
            <button
              type="button"
              onClick={onRequireAuth}
              className="kg-btn-blue w-full lg:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Connexion Google requise</span>
            </button>
          ) : !isEligible ? (
            <div className="px-5 py-3 rounded-xl bg-[#0B0F1A] border border-slate-400/20 inline-flex items-center gap-2 text-xs font-semibold text-slate-400">
              <Lock className="w-4 h-4 text-[#FF9500]" />
              <span>Débloqué à partir du rang Prime 2</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={drawing || eligiblePasses.length === 0}
              onClick={() => void handleDrawClick()}
              className="kg-btn-primary w-full lg:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {drawing
                  ? 'Tirage en cours...'
                  : drawPrice === 0
                  ? 'Tirer un Pass Admin (Offert)'
                  : `Tirer un Pass Admin (${formatMoney(drawPrice, settings.currencySymbol)})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      {lastWon && (
        <div className="bg-[#0B0F1A] border border-[#FF9500]/50 rounded-2xl p-6 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#FF9500]">
            <CheckCircle2 className="w-4 h-4" />
            <span>Félicitations ! Pass Admin obtenu ({lastWon.rarity})</span>
          </div>
          <h4 className="font-display text-lg font-bold text-[#F4F6FA]">{lastWon.passTitle}</h4>
          <p className="text-sm text-slate-300">{lastWon.rewardSummary}</p>
        </div>
      )}

      {/* Pool of Special Admin Passes */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
            Pass Admin Spéciaux disponibles dans le tirage ({activePasses.length})
          </h3>
          <span className="text-xs text-slate-400">Préparés & modifiés par l’admin</span>
        </div>

        {activePasses.length === 0 ? (
          <div className="kg-panel rounded-2xl p-8 text-center text-sm text-slate-400">
            Aucun Pass Admin configuré pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {activePasses.map((pass) => {
              const chancePct =
                totalWeight > 0 && pass.minPrimeLevel <= Math.max(2, userLevel) && (pass.stock === -1 || pass.stock > 0)
                  ? Math.max(1, Math.round((pass.dropWeight / totalWeight) * 100))
                  : 0;
              return (
                <article key={pass.id} className="kg-card rounded-2xl overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="aspect-[4/3] bg-[#0B0F1A] relative overflow-hidden border-b border-slate-400/15">
                      {pass.imageUrl ? (
                        <img
                          src={pass.imageUrl}
                          alt={pass.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Ticket className="w-8 h-8 text-[#FF9500]" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F1A]/85 via-transparent to-transparent" />
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs">
                        <span className={`font-semibold ${RARITY_STYLES[pass.rarity]}`}>
                          {pass.rarity}
                        </span>
                        <span className="font-mono-num text-slate-200">
                          Prime {pass.minPrimeLevel}+
                        </span>
                      </div>
                    </div>

                    <div className="p-4 space-y-2">
                      <h4 className="font-display text-base font-semibold text-[#F4F6FA]">
                        {pass.title}
                      </h4>
                      <p className="text-xs text-slate-400 leading-relaxed">{pass.description}</p>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-slate-400/10 flex items-center justify-between text-xs text-slate-400 font-mono-num">
                    <span>{chancePct > 0 ? `~${chancePct}% chance` : 'Prime 3 requis'}</span>
                    <span>{pass.stock === -1 ? 'Stock illimité' : `${pass.stock} restant(s)`}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* User's Claimed VIP Passes */}
      {user && claims.length > 0 && (
        <div className="kg-panel rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
            Historique de mes Pass Admin tirés ({claims.length})
          </h3>
          <div className="divide-y divide-slate-400/10">
            {claims.map((c) => (
              <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[#F4F6FA]">
                    {c.passTitle}{' '}
                    <span className={`text-xs ${RARITY_STYLES[c.rarity]}`}>· {c.rarity}</span>
                  </p>
                  <p className="text-xs text-slate-400">{c.rewardSummary}</p>
                  {c.adminDeliveryNote && (
                    <p className="text-xs font-mono-num text-[#38BDF8]">
                      Livraison Admin : {c.adminDeliveryNote}
                    </p>
                  )}
                </div>
                <span className="text-xs font-semibold text-[#FF9500] shrink-0">
                  {c.status === 'delivered' ? 'Livré' : 'En préparation admin'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
