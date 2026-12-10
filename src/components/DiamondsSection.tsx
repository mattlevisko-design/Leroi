import React, { useState } from 'react';
import { Check, Gem, Plus, Ticket, Zap } from 'lucide-react';
import {
  formatMoney,
  type DiamondPack,
  type DiscountTicket,
  type PrimeLevel,
  type SiteSettings,
} from '../types';
import {
  PlayerUidVerifier,
  type ServerRegion,
  type VerifiedPlayerState,
} from './PlayerUidVerifier';

interface DiamondsSectionProps {
  packs: DiamondPack[];
  settings: SiteSettings;
  userPrimeLevel: PrimeLevel;
  activeTicketsCount: number;
  bestTicket?: DiscountTicket | null;
  targetFreeFireUid: string;
  onTargetUidChange: (uid: string) => void;
  verifiedPlayer: VerifiedPlayerState;
  onVerifiedPlayerChange: (next: VerifiedPlayerState) => void;
  onAddToCart: (pack: DiamondPack, openDrawer?: boolean) => void;
}

export const DiamondsSection: React.FC<DiamondsSectionProps> = ({
  packs,
  settings,
  userPrimeLevel,
  activeTicketsCount,
  bestTicket,
  targetFreeFireUid,
  onTargetUidChange,
  verifiedPlayer,
  onVerifiedPlayerChange,
  onAddToCart,
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [addedPackId, setAddedPackId] = useState<string | null>(null);
  const [region, setRegion] = useState<ServerRegion>(verifiedPlayer.region || 'Afrique / MENA');

  const activePacks = packs
    .filter((p) => p.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const handleQuickCartAdd = (pack: DiamondPack) => {
    onAddToCart(pack, false);
    setAddedPackId(pack.id);
    window.setTimeout(() => {
      setAddedPackId((cur) => (cur === pack.id ? null : cur));
    }, 1200);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 border-b border-slate-400/15 pb-6">
        <div className="space-y-2 lg:max-w-md">
          <p className="text-xs text-[#38BDF8] font-semibold">Recharge Directe Free Fire</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F6FA]">
            Packs Diamants Free Fire
          </h2>
          <p className="text-sm text-slate-400">
            1. Renseignez votre ID joueur Free Fire · 2. Choisissez votre pack pour être crédité en quelques minutes.
          </p>
        </div>

        <div className="w-full lg:w-[560px]">
          <PlayerUidVerifier
            uid={targetFreeFireUid}
            region={region}
            verifiedPlayer={verifiedPlayer}
            onUidChange={onTargetUidChange}
            onRegionChange={setRegion}
            onVerifiedChange={onVerifiedPlayerChange}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          2. Sélectionnez votre pack · {activePacks.length} offre{activePacks.length > 1 ? 's' : ''} disponible{activePacks.length > 1 ? 's' : ''} ({region})
        </span>
        {activeTicketsCount > 0 && bestTicket ? (
          <span className="inline-flex items-center gap-1.5 text-[#FF9500] font-semibold">
            <Ticket className="w-3.5 h-3.5" />
            <span>
              {activeTicketsCount} ticket{activeTicketsCount > 1 ? 's' : ''} de réduction (2 usages) disponible{activeTicketsCount > 1 ? 's' : ''} dans le panier (jusqu’à -{bestTicket.discountPercent}%)
            </span>
          </span>
        ) : (
          <span>
            {userPrimeLevel === 0
              ? `Atteignez Prime 1 dès ${formatMoney(settings.prime1Threshold, settings.currencySymbol)} pour gagner votre premier ticket -${settings.prime3DiscountLow}% (2 usages)`
              : `Rang Prime ${userPrimeLevel} · Utilisez ou obtenez de nouveaux tickets de réduction 2 usages dans la Boutique Prime`}
          </span>
        )}
      </div>

      {activePacks.length === 0 ? (
        <div className="kg-panel rounded-2xl p-10 text-center text-sm text-slate-400">
          Aucun pack de diamants disponible pour le moment.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activePacks.map((pack) => {
            const totalDiamonds = pack.diamonds + pack.bonusDiamonds;
            const justAdded = addedPackId === pack.id;

            return (
              <article
                key={pack.id}
                className="kg-card rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-[#0B0F1A] relative overflow-hidden border-b border-slate-400/15 group">
                    {!failedImages[pack.id] && pack.imageUrl ? (
                      <img
                        src={pack.imageUrl}
                        alt={pack.title}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [pack.id]: true }))}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#12192B] to-[#0B0F1A] gap-2">
                        <Gem className="w-10 h-10 text-[#38BDF8]" />
                        <span className="font-mono-num text-sm text-[#F4F6FA]">{totalDiamonds} Diamants</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F1A]/90 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-baseline justify-between">
                      <span className="font-mono-num text-xl font-bold text-[#38BDF8]">
                        {pack.diamonds.toLocaleString('fr-FR')}
                        {pack.bonusDiamonds > 0 && (
                          <span className="text-[#FF9500] text-sm ml-1.5 font-semibold">
                            +{pack.bonusDiamonds} bonus
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 space-y-2">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className={pack.featured ? 'text-[#FF9500] font-semibold' : ''}>
                        {pack.featured ? 'Populaire' : 'Recharge ID'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{totalDiamonds.toLocaleString('fr-FR')} diamants</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
                      {pack.title}
                    </h3>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 flex items-center justify-between gap-3 border-t border-slate-400/10">
                  <div>
                    <p className="font-mono-num text-lg font-bold text-[#F4F6FA]">
                      {formatMoney(pack.price, settings.currencySymbol)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleQuickCartAdd(pack)}
                      className={`kg-btn-secondary inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                        justAdded ? 'border-[#38BDF8] text-[#38BDF8]' : ''
                      }`}
                      title="Ajouter au panier"
                    >
                      {justAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#38BDF8]" />
                          <span>Ajouté</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Panier</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddToCart(pack, true)}
                      className="kg-btn-primary group inline-flex items-center gap-1.5 px-4 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5 transition-transform duration-150 group-hover:scale-110" />
                      <span>Acheter</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
