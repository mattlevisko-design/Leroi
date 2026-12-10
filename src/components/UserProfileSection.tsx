import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Crown,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  Save,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Ticket,
  UserRound,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatMoney,
  maskEmail,
  type AccountForSale,
  type DiscountTicket,
  type LeaderboardEntry,
  type Order,
  type PrimePassClaim,
  type SiteSettings,
  type UserProfile,
} from '../types';
import {
  fetchAllRegisteredProfilesPublic,
  fetchAllRegisteredUsersForAdmin,
  fetchUserOrders,
  fetchUserPrimePassClaims,
  updateUserProfileInfo,
} from '../services/storeService';
import { PrimeDiamondLogo, PrimeProgressCard } from './PrimeDiamondLogo';

interface UserProfileSectionProps {
  user: User | null;
  profile: UserProfile | null;
  isAdmin?: boolean;
  settings: SiteSettings;
  accounts: AccountForSale[];
  discountTickets: DiscountTicket[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onProfileUpdated: () => Promise<void>;
  onOpenAccountsMarketplace: () => void;
  onOpenPrimeShop: () => void;
}

export const UserProfileSection: React.FC<UserProfileSectionProps> = ({
  user,
  profile,
  isAdmin = false,
  settings,
  accounts,
  discountTickets,
  onSignIn,
  onSignOut,
  onProfileUpdated,
  onOpenAccountsMarketplace,
  onOpenPrimeShop,
}) => {
  const [profileTab, setProfileTab] = useState<'my_profile' | 'directory'>('my_profile');
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [freeFireUid, setFreeFireUid] = useState(profile?.freeFireUid || '');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [passClaims, setPassClaims] = useState<PrimePassClaim[]>([]);

  const [registeredProfiles, setRegisteredProfiles] = useState<LeaderboardEntry[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(false);
  const [directorySearch, setDirectorySearch] = useState('');
  const [primeFilter, setPrimeFilter] = useState<'all' | '1+' | '2+' | '3'>('all');

  const loadDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    try {
      const publicEntries = await fetchAllRegisteredProfilesPublic();
      if (isAdmin) {
        try {
          const allUsers = await fetchAllRegisteredUsersForAdmin();
          const byId = new Map<string, LeaderboardEntry>();
          for (const entry of publicEntries) {
            byId.set(entry.userId, entry);
          }
          for (const u of allUsers) {
            const existing = byId.get(u.uid);
            byId.set(u.uid, {
              userId: u.uid,
              displayName: u.displayName || existing?.displayName || 'Joueur',
              maskedEmail: maskEmail(u.email) || existing?.maskedEmail,
              avatarUrl: u.avatarUrl || existing?.avatarUrl || '',
              primeLevel: u.primeLevel,
              weeklySpent: u.weeklySpent,
              totalSpent: u.totalSpent,
              weekKey: u.weekKey,
              ordersCount: u.ordersCount,
              updatedAt: u.updatedAt,
            });
          }
          setRegisteredProfiles(
            Array.from(byId.values()).sort((a, b) => b.totalSpent - a.totalSpent)
          );
          return;
        } catch {
          // Fall back to public directory if admin fetch is unavailable
        }
      }
      setRegisteredProfiles(publicEntries);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDirectory(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory, profile?.uid, profile?.displayName, profile?.ordersCount]);

  const filteredDirectory = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return registeredProfiles.filter((entry) => {
      if (primeFilter === '1+' && entry.primeLevel < 1) return false;
      if (primeFilter === '2+' && entry.primeLevel < 2) return false;
      if (primeFilter === '3' && entry.primeLevel !== 3) return false;
      if (!q) return true;
      const nameMatch = (entry.displayName || '').toLowerCase().includes(q);
      const emailMatch = (entry.maskedEmail || '').toLowerCase().includes(q);
      return nameMatch || emailMatch;
    });
  }, [registeredProfiles, directorySearch, primeFilter]);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setFreeFireUid(profile?.freeFireUid || '');
  }, [profile, user]);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setPassClaims([]);
      return;
    }
    setLoadingOrders(true);
    Promise.all([fetchUserOrders(user.uid), fetchUserPrimePassClaims(user.uid)])
      .then(([ords, claims]) => {
        setOrders(ords);
        setPassClaims(claims);
      })
      .catch(console.error)
      .finally(() => setLoadingOrders(false));
  }, [user, profile?.ordersCount]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setSaveMessage('');
    try {
      await updateUserProfileInfo(user.uid, displayName, freeFireUid, profile?.avatarUrl || user.photoURL || '');
      await onProfileUpdated();
      await loadDirectory();
      setSaveMessage('Profil mis à jour.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const renderDirectory = () => (
    <div className="space-y-6">
      <div className="kg-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-[#38BDF8] font-medium inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>Annuaire des membres Leroi Store</span>
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F4F6FA]">
              Comptes enregistrés ({registeredProfiles.length})
            </h3>
            <p className="text-xs text-slate-400">
              Tous les joueurs inscrits avec leur pseudo et leur adresse Gmail partiellement masquée pour protéger leur confidentialité.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadDirectory()}
            disabled={loadingDirectory}
            className="kg-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDirectory ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={directorySearch}
              onChange={(e) => setDirectorySearch(e.target.value)}
              placeholder="Rechercher par pseudo ou Gmail masqué..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'Tous' },
                { id: '1+', label: 'Prime 1+' },
                { id: '2+', label: 'Prime 2+' },
                { id: '3', label: 'Prime 3' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPrimeFilter(f.id)}
                className={`kg-btn-tactile px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  primeFilter === f.id
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#0B0F1A] border border-slate-400/20 text-slate-300 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loadingDirectory && registeredProfiles.length === 0 ? (
        <div className="kg-panel rounded-2xl p-10 text-center text-sm text-slate-400">
          Chargement des comptes enregistrés...
        </div>
      ) : filteredDirectory.length === 0 ? (
        <div className="kg-panel rounded-2xl p-10 text-center text-sm text-slate-400">
          Aucun compte enregistré ne correspond à cette recherche.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDirectory.map((entry) => {
            const isSelf = user?.uid === entry.userId;
            const displayedMail =
              entry.maskedEmail ||
              (isSelf && profile?.email ? maskEmail(profile.email) : 'Gmail vérifié (masqué)');
            return (
              <div
                key={entry.userId}
                className={`kg-card rounded-2xl p-5 space-y-4 ${
                  isSelf ? 'border-[#38BDF8]/55' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#0B0F1A] border border-slate-400/20 overflow-hidden flex items-center justify-center shrink-0">
                      {entry.avatarUrl ? (
                        <img
                          src={entry.avatarUrl}
                          alt={entry.displayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-display text-sm font-bold text-[#FF9500]">
                          {(entry.displayName || 'J').slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-base font-semibold text-[#F4F6FA] truncate">
                        {entry.displayName}
                        {isSelf && (
                          <span className="text-xs text-[#38BDF8] font-medium ml-1.5">(Vous)</span>
                        )}
                      </p>
                      <p className="inline-flex items-center gap-1.5 text-xs font-mono-num text-slate-400 truncate max-w-full">
                        <Mail className="w-3 h-3 text-[#38BDF8] shrink-0" />
                        <span className="truncate">{displayedMail}</span>
                      </p>
                    </div>
                  </div>
                  <PrimeDiamondLogo level={entry.primeLevel} size="sm" />
                </div>

                <div className="pt-3 border-t border-slate-400/15 flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-mono-num">
                    {entry.ordersCount} commande{entry.ordersCount > 1 ? 's' : ''}
                  </span>
                  <span className="font-mono-num font-semibold text-[#FF9500]">
                    {formatMoney(entry.totalSpent, settings.currencySymbol)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const tabSwitcher = (
    <div className="inline-flex p-1 rounded-xl bg-[#0B0F1A] border border-slate-400/20 gap-1 mb-6">
      <button
        type="button"
        onClick={() => setProfileTab('my_profile')}
        className={`kg-btn-tactile inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
          profileTab === 'my_profile'
            ? 'bg-[#2563EB] text-white'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        <UserRound className="w-3.5 h-3.5" />
        <span>Mon Profil</span>
      </button>
      <button
        type="button"
        onClick={() => setProfileTab('directory')}
        className={`kg-btn-tactile inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
          profileTab === 'directory'
            ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] text-[#0B0F1A]'
            : 'text-[#FF9500] hover:bg-[#FF6B00]/10'
        }`}
      >
        <Users className="w-3.5 h-3.5" />
        <span>Comptes enregistrés ({registeredProfiles.length})</span>
      </button>
    </div>
  );

  if (profileTab === 'directory') {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        {tabSwitcher}
        {renderDirectory()}
      </section>
    );
  }

  if (!user || !profile) {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="flex justify-center">{tabSwitcher}</div>
        <div className="max-w-4xl mx-auto kg-panel rounded-2xl p-8 sm:p-10 text-center space-y-6">
          <div className="flex justify-center">
            <PrimeDiamondLogo level={3} size="lg" showLabel={false} />
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <h2 className="font-display text-2xl font-bold text-[#F4F6FA]">
              Connectez-vous à votre espace Leroi Store
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Accédez à votre progression Prime (Diamant Doré 1 à 3), vos tickets de réduction à 2 usages, la Boutique VIP Prime 2 & 3, vos inscriptions tournois et votre historique.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="kg-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Se connecter avec Google</span>
          </button>
        </div>
      </section>
    );
  }

  const myListings = accounts.filter((a) => a.sellerType === 'user' && a.sellerId === user.uid);
  const purchasedAccounts = accounts.filter((a) => a.buyerId === user.uid);
  const activeTickets = discountTickets.filter((t) => t.active && t.usesRemaining > 0);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {tabSwitcher}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-400/15 pb-6">
        <div>
          <p className="text-xs text-[#38BDF8] font-medium">{profile.email}</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F6FA]">
            Mon Espace & Programme Prime
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenPrimeShop}
            className="kg-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Boutique Prime 2 & 3</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="kg-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold hover:border-red-400/50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      {/* Prime Progression Card */}
      <PrimeProgressCard
        totalSpent={profile.totalSpent}
        primeLevel={profile.primeLevel}
        settings={settings}
      />

      {/* 2-Use Discount Tickets & Prime Pass Claims */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="kg-panel rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-[#F4F6FA] inline-flex items-center gap-2">
              <Ticket className="w-4 h-4 text-[#FF9500]" />
              <span>Mes Tickets de Réduction (2 usages)</span>
            </h3>
            <span className="text-xs font-mono-num text-[#38BDF8] font-semibold">
              {activeTickets.length} actif{activeTickets.length > 1 ? 's' : ''}
            </span>
          </div>
          {discountTickets.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Les réductions permanentes ont été remplacées par des tickets à 2 usages. Atteignez Prime 1, 2 ou 3 ou tentez les Pass Admin dans la Boutique Prime pour en obtenir.
            </p>
          ) : (
            <div className="space-y-2.5">
              {discountTickets.map((t) => {
                const isUsable = t.active && t.usesRemaining > 0;
                return (
                  <div
                    key={t.id}
                    className={`rounded-xl p-3.5 border flex items-center justify-between gap-3 ${
                      isUsable
                        ? 'bg-[#0B0F1A] border-[#FF8A00]/40'
                        : 'bg-[#0B0F1A]/60 border-slate-400/15 opacity-60'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-[#F4F6FA] truncate">{t.label}</p>
                      <p className="text-xs text-slate-400 font-mono-num">
                        Code : {t.code} · {t.usesRemaining}/{t.maxUses} usage(s) restant(s)
                      </p>
                    </div>
                    <span className="font-mono-num text-sm font-bold text-[#FF9500] shrink-0">
                      -{t.discountPercent}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="kg-panel rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-[#F4F6FA] inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#38BDF8]" />
              <span>Mes Pass Admin VIP obtenus</span>
            </h3>
            <button
              type="button"
              onClick={onOpenPrimeShop}
              className="kg-btn-tactile text-xs text-[#38BDF8] font-medium hover:underline cursor-pointer"
            >
              Ouvrir la Boutique Prime
            </button>
          </div>
          {passClaims.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              {profile.primeLevel >= 2
                ? 'Votre rang Prime vous donne accès aux Pass Admin spéciaux aléatoires dans la Boutique Prime 2 & 3.'
                : `Débloquez le rang Prime 2 (${formatMoney(settings.prime2Threshold, settings.currencySymbol)}) pour accéder aux Pass Admin aléatoires.`}
            </p>
          ) : (
            <div className="divide-y divide-slate-400/10">
              {passClaims.map((claim) => (
                <div key={claim.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#F4F6FA] truncate">{claim.passTitle}</p>
                    <span className="text-xs font-semibold text-[#FF9500] shrink-0">
                      {claim.rarity} · {claim.status === 'delivered' ? 'Livré' : 'En préparation'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{claim.rewardSummary}</p>
                  {claim.adminDeliveryNote && (
                    <p className="text-xs font-mono-num text-[#38BDF8] bg-[#0B0F1A] rounded-lg px-2.5 py-1.5 border border-[#38BDF8]/30">
                      Admin : {claim.adminDeliveryNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* My Listings & Purchased Accounts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="kg-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#F4F6FA] inline-flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#38BDF8]" />
              <span>Mes comptes en vente ({myListings.length})</span>
            </h3>
            <button
              type="button"
              onClick={onOpenAccountsMarketplace}
              className="kg-btn-tactile text-xs text-[#38BDF8] font-medium hover:underline cursor-pointer"
            >
              Gérer dans le marché
            </button>
          </div>
          {myListings.length === 0 ? (
            <p className="text-xs text-slate-400">Vous n’avez aucun compte en vente actuellement.</p>
          ) : (
            <div className="divide-y divide-slate-400/10">
              {myListings.map((acc) => (
                <div key={acc.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-[#F4F6FA] font-medium truncate">{acc.title}</p>
                    <p className="text-xs text-slate-400">
                      {acc.status === 'sold' ? 'Vendu' : 'En ligne'} · {acc.photoUrls.length} photo(s)
                    </p>
                  </div>
                  <span className="font-mono-num text-xs text-[#FF9500] shrink-0">
                    {formatMoney(acc.price, settings.currencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="kg-panel rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#F4F6FA] inline-flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#FF9500]" />
            <span>Mes comptes achetés ({purchasedAccounts.length})</span>
          </h3>
          {purchasedAccounts.length === 0 ? (
            <p className="text-xs text-slate-400">Aucun compte acheté pour le moment.</p>
          ) : (
            <div className="divide-y divide-slate-400/10">
              {purchasedAccounts.map((acc) => (
                <div key={acc.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-[#F4F6FA] font-medium truncate">{acc.title}</p>
                    <p className="text-xs text-[#38BDF8]">{acc.rank} · Niv. {acc.level}</p>
                  </div>
                  <span className="font-mono-num text-xs text-slate-400 shrink-0">
                    {formatMoney(acc.price, settings.currencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Two columns: Player Settings & Order History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 kg-panel rounded-2xl p-6 space-y-4 h-fit"
        >
          <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
            Informations Joueur
          </h3>

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Pseudo affiché (Classement)</label>
            <input
              type="text"
              required
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">ID Joueur Free Fire (UID)</label>
            <input
              type="text"
              maxLength={32}
              value={freeFireUid}
              onChange={(e) => setFreeFireUid(e.target.value)}
              placeholder="Ex: 1849203941"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          {saveMessage && <p className="text-xs text-[#FF9500]">{saveMessage}</p>}

          <button
            type="submit"
            disabled={saving}
            className="kg-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Enregistrement...' : 'Enregistrer'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 kg-panel rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
            Historique de mes commandes
          </h3>

          {loadingOrders ? (
            <p className="text-sm text-slate-400">Chargement de vos commandes...</p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-slate-400">Aucune commande effectuée pour le moment.</p>
          ) : (
            <div className="divide-y divide-slate-400/15">
              {orders.map((ord) => (
                <div key={ord.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-medium text-[#F4F6FA] truncate">{ord.itemTitle}</p>
                    <p className="text-xs text-slate-400 font-mono-num">
                      UID : {ord.freeFireUid} ·{' '}
                      {ord.status === 'completed'
                        ? 'Livrée'
                        : ord.status === 'cancelled'
                        ? 'Annulée'
                        : 'En traitement'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-num text-sm font-semibold text-[#F4F6FA]">
                      {formatMoney(ord.finalPrice, settings.currencySymbol)}
                    </p>
                    {ord.discountPercent > 0 && (
                      <p className="text-xs text-[#FF9500]">-{ord.discountPercent}% Ticket</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
