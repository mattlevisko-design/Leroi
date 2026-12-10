import React, { useState } from 'react';
import { ArrowRight, Crown, Download, Megaphone, X, Zap } from 'lucide-react';
import type { Announcement, PrimeLevel, SiteSettings } from '../types';
import type { ApkConfig } from '../services/storeService';
import { PrimeDiamondLogo } from './PrimeDiamondLogo';

interface HeroSectionProps {
  settings: SiteSettings;
  announcements: Announcement[];
  userPrimeLevel: PrimeLevel;
  apkConfig?: ApkConfig | null;
  onExploreDiamonds: () => void;
  onOpenPrimeShop: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  settings,
  announcements,
  userPrimeLevel,
  apkConfig,
  onExploreDiamonds,
  onOpenPrimeShop,
}) => {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [imgError, setImgError] = useState(false);
  const activeAnnouncements = announcements.filter((a) => a.active);

  return (
    <section className="border-b border-slate-400/15">
      {/* Slim announcement banner (<= 40px) */}
      {!bannerDismissed && settings.bannerNotice && (
        <div className="bg-[#12192B]/90 border-b border-slate-400/15 h-10 px-4 flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-2.5 text-xs text-[#FF9500] truncate">
            <Megaphone className="w-3.5 h-3.5 shrink-0 text-[#38BDF8]" />
            <span className="truncate font-medium">{settings.bannerNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            className="kg-btn-tactile text-slate-400 hover:text-white p-1 shrink-0 cursor-pointer"
            aria-label="Fermer l'annonce"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
        {/* 2-Column Kelly Gaming Style Split Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-[#38BDF8] font-semibold">
                <Zap className="w-3.5 h-3.5 text-[#FF8A00]" />
                <span>Recharge Free Fire Express · Afrique & MENA</span>
              </span>
              <span aria-hidden="true">·</span>
              <PrimeDiamondLogo level={userPrimeLevel} size="sm" />
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F4F6FA] leading-[1.08] max-w-2xl">
              {settings.heroTitle}
            </h1>

            <p className="text-base text-slate-300 leading-relaxed max-w-xl">
              {settings.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onExploreDiamonds}
                className="kg-btn-primary group inline-flex items-center gap-2 px-6 py-3.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Recharger par ID</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={onOpenPrimeShop}
                className="kg-btn-secondary inline-flex items-center gap-2 px-5 py-3.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crown className="w-4 h-4 text-[#FF9500]" />
                <span>Boutique Prime 2 & 3</span>
              </button>
              {apkConfig?.available && apkConfig.downloadUrl && (
                <a
                  href={apkConfig.downloadUrl}
                  download={
                    apkConfig.sourceType === 'file'
                      ? apkConfig.fileName || 'Leroi-Store.apk'
                      : undefined
                  }
                  target={apkConfig.sourceType === 'file' ? undefined : '_blank'}
                  rel={apkConfig.sourceType === 'file' ? undefined : 'noopener noreferrer'}
                  className="kg-btn-blue inline-flex items-center gap-2 px-5 py-3.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Télécharger l’APK (v{apkConfig.version || '1.0.0'})</span>
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-2xl overflow-hidden bg-[#12192B] border border-slate-400/20 shadow-2xl">
              {!imgError && settings.heroImageUrl ? (
                <img
                  src={settings.heroImageUrl}
                  alt={settings.storeName}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#12192B] to-[#0B0F1A] p-6 text-center space-y-3">
                  <PrimeDiamondLogo level={3} size="lg" showLabel={false} />
                  <p className="font-display text-lg font-semibold text-[#F4F6FA]">{settings.storeName}</p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F1A]/80 via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-xs text-slate-200 pointer-events-none">
                <span>Livraison directe par UID Free Fire</span>
                <span className="text-[#FF9500] font-semibold">Wave · Orange · MTN · Airtel · Moov</span>
              </div>
            </div>
          </div>
        </div>

        {/* 4-column Kelly Gaming Trust Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-slate-400/15">
          <div className="space-y-1">
            <p className="text-xs text-[#38BDF8] font-medium">Paiement Mobile & Carte</p>
            <p className="font-display text-lg font-semibold text-[#F4F6FA]">Wave, Orange, MTN, Airtel, Moov</p>
            <p className="text-xs text-slate-400">Sans carte bancaire obligatoire</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#38BDF8] font-medium">Tournois du Samedi</p>
            <p className="font-display text-lg font-semibold text-[#F4F6FA]">Cannette & Cagnotte</p>
            <p className="text-xs text-slate-400">Payez votre place et jouez le Samedi</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#FF9500] font-medium">Tickets 2 Usages</p>
            <p className="font-display text-lg font-semibold text-[#F4F6FA]">
              Jusqu’à -{settings.prime3DiscountHigh}% par ticket
            </p>
            <p className="text-xs text-slate-400">2 utilisations par ticket débloqué</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#FF9500] font-medium">Boutique Prime 2 & 3</p>
            <p className="font-display text-lg font-semibold text-[#FF9500]">
              Pass Admin Aléatoires
            </p>
            <p className="text-xs text-slate-400">Accès exclusif aux récompenses VIP</p>
          </div>
        </div>

        {/* Live Store Announcements published by Admin */}
        {activeAnnouncements.length > 0 && (
          <div className="pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#F4F6FA]">
                Annonces & Nouveautés Boutique
              </h2>
              <span className="text-xs text-slate-400">
                {activeAnnouncements.length} annonce{activeAnnouncements.length > 1 ? 's' : ''} active{activeAnnouncements.length > 1 ? 's' : ''}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeAnnouncements.map((ann) => (
                <article
                  key={ann.id}
                  className="kg-card rounded-xl p-5 flex gap-4 items-start"
                >
                  {ann.imageUrl && (
                    <img
                      src={ann.imageUrl}
                      alt={ann.title}
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 rounded-lg object-cover shrink-0 border border-slate-400/20"
                    />
                  )}
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className={ann.category === 'promo' ? 'text-[#FF9500] font-semibold' : 'text-[#38BDF8] font-semibold'}>
                        {ann.category === 'promo'
                          ? 'Promotion'
                          : ann.category === 'nouveaute'
                          ? 'Nouveauté'
                          : 'Information'}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#F4F6FA] truncate">
                      {ann.title}
                    </h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{ann.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
