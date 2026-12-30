/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { ArrowRight, Crown, Gem, Trophy } from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_DIAMOND_PACKS,
  DEFAULT_PRIME_PASSES,
  DEFAULT_PRIME_SHOP_CONFIG,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TOURNAMENTS,
  formatMoney,
  type AccountForSale,
  type Announcement,
  type CartItem,
  type DiamondPack,
  type DiscountTicket,
  type LeaderboardEntry,
  type PrimePass,
  type PrimeShopConfig,
  type SiteSettings,
  type Tournament,
  type TournamentRegistration,
  type UserProfile,
} from './types';
import {
  checkIsAdmin,
  ensureUserProfile,
  fetchApkConfig,
  fetchMyTournamentRegistrations,
  fetchUserDiscountTickets,
  fetchWeeklyLeaderboard,
  seedInitialCatalogIfEmpty,
  type ApkConfig,
} from './services/storeService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type ActiveSection } from './components/Header';
import { BottomNavBar } from './components/BottomNavBar';
import { HeroSection } from './components/HeroSection';
import { DiamondsSection } from './components/DiamondsSection';
import { AccountsMarketplace } from './components/AccountsMarketplace';
import { TournamentsSection } from './components/TournamentsSection';
import { PrimeShopSection } from './components/PrimeShopSection';
import { LeaderboardSection } from './components/LeaderboardSection';
import { UserProfileSection } from './components/UserProfileSection';
import { AdminPortal } from './components/AdminPortal';
import { SensiSection } from './components/SensiSection';
import { DrkChat } from './components/DrkChat';
import { CartDrawer } from './components/CartDrawer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PrimeDiamondLogo } from './components/PrimeDiamondLogo';
import type { VerifiedPlayerState } from './components/PlayerUidVerifier';

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('diamonds');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [isSeeded, setIsSeeded] = useState(false);
  const [packs, setPacks] = useState<DiamondPack[]>(DEFAULT_DIAMOND_PACKS);
  const [accounts, setAccounts] = useState<AccountForSale[]>(DEFAULT_ACCOUNTS);
  const [announcements, setAnnouncements] = useState<Announcement[]>(DEFAULT_ANNOUNCEMENTS);
  const [tournaments, setTournaments] = useState<Tournament[]>(DEFAULT_TOURNAMENTS);
  const [primeShopConfig, setPrimeShopConfig] = useState<PrimeShopConfig>(DEFAULT_PRIME_SHOP_CONFIG);
  const [primePasses, setPrimePasses] = useState<PrimePass[]>(DEFAULT_PRIME_PASSES);

  const [discountTickets, setDiscountTickets] = useState<DiscountTicket[]>([]);
  const [myTournamentRegistrations, setMyTournamentRegistrations] = useState<TournamentRegistration[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  const [apkConfig, setApkConfig] = useState<ApkConfig | null>(null);

  useEffect(() => {
    void fetchApkConfig().then(setApkConfig);
  }, []);

  const [lastClientSection, setLastClientSection] = useState<Exclude<ActiveSection, 'admin'>>('diamonds');
  const [targetFreeFireUid, setTargetFreeFireUid] = useState('');
  const [verifiedPlayer, setVerifiedPlayer] = useState<VerifiedPlayerState>({
    uid: '',
    nickname: '',
    region: 'Afrique / MENA',
    confirmed: false,
  });
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(() => {
    try {
      return window.location.search.includes('optgateway_return=1');
    } catch {
      return false;
    }
  });

  const navigateTo = (section: ActiveSection) => {
    setActiveSection(section);
    if (section !== 'admin') {
      setLastClientSection(section);
    }
  };

  const handleTargetUidChange = (uid: string) => {
    setTargetFreeFireUid(uid);
    setVerifiedPlayer((prev) =>
      prev.uid === uid.trim()
        ? prev
        : {
            uid: uid.trim(),
            nickname: '',
            region: prev.region,
            confirmed: false,
          }
    );
  };

  const loadLeaderboard = useCallback(async () => {
    setLoadingLeaderboard(true);
    try {
      const entries = await fetchWeeklyLeaderboard();
      setLeaderboard(entries);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingLeaderboard(false);
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        try {
          const adminFlag = await checkIsAdmin(firebaseUser);
          setIsAdmin(adminFlag);
          if (adminFlag) {
            await seedInitialCatalogIfEmpty(firebaseUser);
          }
        } catch (err) {
          console.error(err);
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
        setDiscountTickets([]);
        setMyTournamentRegistrations([]);
      }
    });
    return unsub;
  }, []);

  // Sync user profile, 2-use discount tickets, and tournament registrations
  const refreshUserProfile = useCallback(async () => {
    if (!user) return;
    const p = await ensureUserProfile(user, settings);
    setProfile(p);
    try {
      const [tickets, regs] = await Promise.all([
        fetchUserDiscountTickets(user.uid),
        fetchMyTournamentRegistrations(user.uid),
      ]);
      setDiscountTickets(tickets);
      setMyTournamentRegistrations(regs);
    } catch (err) {
      console.error(err);
    }
  }, [user, settings]);

  useEffect(() => {
    if (authReady && user) {
      void refreshUserProfile();
    }
  }, [authReady, user, refreshUserProfile]);

  useEffect(() => {
    if (profile?.freeFireUid && !targetFreeFireUid) {
      setTargetFreeFireUid(profile.freeFireUid);
    }
  }, [profile?.freeFireUid, targetFreeFireUid]);

  // Public Firestore real-time catalog sync
  useEffect(() => {
    const unsubSettings = onSnapshot(
      doc(db, 'site_settings', 'main'),
      (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as SiteSettings);
          setIsSeeded(true);
        } else {
          setIsSeeded(false);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'site_settings/main')
    );

    const unsubPacks = onSnapshot(
      query(collection(db, 'diamond_packs'), orderBy('sortOrder', 'asc'), limit(30)),
      (snap) => {
        if (!snap.empty) {
          setPacks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiamondPack, 'id'>) })));
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'diamond_packs')
    );

    const unsubAccounts = onSnapshot(
      query(collection(db, 'accounts_for_sale'), orderBy('createdAt', 'desc'), limit(40)),
      (snap) => {
        if (!snap.empty) {
          setAccounts(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AccountForSale, 'id'>) }))
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'accounts_for_sale')
    );

    const unsubAnn = onSnapshot(
      query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(20)),
      (snap) => {
        if (!snap.empty) {
          setAnnouncements(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }))
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
    );

    const unsubTournaments = onSnapshot(
      query(collection(db, 'tournaments'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        if (!snap.empty) {
          setTournaments(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tournament, 'id'>) }))
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tournaments')
    );

    const unsubPrimeShopConfig = onSnapshot(
      doc(db, 'prime_shop_config', 'main'),
      (snap) => {
        if (snap.exists()) {
          setPrimeShopConfig(snap.data() as PrimeShopConfig);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'prime_shop_config/main')
    );

    const unsubPrimePasses = onSnapshot(
      query(collection(db, 'prime_passes'), limit(40)),
      (snap) => {
        if (!snap.empty) {
          setPrimePasses(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PrimePass, 'id'>) }))
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'prime_passes')
    );

    void loadLeaderboard();

    return () => {
      unsubSettings();
      unsubPacks();
      unsubAccounts();
      unsubAnn();
      unsubTournaments();
      unsubPrimeShopConfig();
      unsubPrimePasses();
    };
  }, [loadLeaderboard]);

  const handleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    sessionStorage.removeItem('leroi_admin_unlocked');
    await signOut(auth);
  };

  const handleAddPackToCart = (pack: DiamondPack, openDrawer = true) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === pack.id);
      if (existing) {
        return prev.map((i) => (i.id === pack.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          id: pack.id,
          itemType: 'diamonds',
          title: pack.title,
          subtitle: `${pack.diamonds + pack.bonusDiamonds} Diamants Free Fire`,
          price: pack.price,
          imageUrl: pack.imageUrl,
          quantity: 1,
        },
      ];
    });
    if (openDrawer) {
      setCartOpen(true);
    }
  };

  const handleAddAccountToCart = (acc: AccountForSale) => {
    if (acc.status === 'sold') return;
    setCart((prev) => {
      if (prev.some((i) => i.id === acc.id)) return prev;
      return [
        ...prev,
        {
          id: acc.id,
          itemType: 'account',
          title: acc.title,
          subtitle: `${acc.rank} · Niv. ${acc.level}`,
          price: acc.price,
          imageUrl: acc.photoUrls[0] || '/src/assets/images/account_grandmaster_bundle_1796589569919.jpg',
          quantity: 1,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleAddTournamentToCart = (tournament: Tournament) => {
    if (tournament.status !== 'open') return;
    setCart((prev) => {
      if (prev.some((i) => i.id === tournament.id && i.itemType === 'tournament')) return prev;
      return [
        ...prev,
        {
          id: tournament.id,
          itemType: 'tournament',
          title: tournament.title,
          subtitle: `Place Tournoi ${tournament.mode} · ${tournament.saturdayLabel}`,
          price: tournament.entryFee,
          imageUrl:
            tournament.imageUrl || '/src/assets/images/hero_leroi_store_1796589570568.jpg',
          quantity: 1,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleAddPrimeDrawToCart = (drawPrice: number, primeLevel: 2 | 3) => {
    const drawId = `prime_draw_p${primeLevel}`;
    setCart((prev) => {
      const withoutPrevDraw = prev.filter((i) => i.itemType !== 'prime_pass');
      return [
        ...withoutPrevDraw,
        {
          id: drawId,
          itemType: 'prime_pass',
          title: `Tirage Pass Admin Spécial (Prime ${primeLevel})`,
          subtitle: 'Pass aléatoire préparé par l’équipe Admin',
          price: drawPrice,
          imageUrl: '/src/assets/images/pack_diamonds_cyber_1796590825581.jpg',
          quantity: 1,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleUpdateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const usableTickets = discountTickets
    .filter((t) => t.active && t.usesRemaining > 0)
    .sort((a, b) => b.discountPercent - a.discountPercent);
  const bestTicket = usableTickets[0] ?? null;

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const topThreeLeaderboard = leaderboard.slice(0, 3);

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col kg-bg text-[#F4F6FA]">
        <Header
          storeName={settings.storeName}
          activeSection={activeSection}
          onSelectClientMode={() => navigateTo(lastClientSection)}
          onSelectAdminMode={() => navigateTo('admin')}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
          apkConfig={apkConfig}
        />

        <main className="flex-1">
          {/* Sub-switch inside Boutique between Diamants and VIP Prime 2 & 3 Shop */}
          {(activeSection === 'diamonds' || activeSection === 'primeshop') && (
            <div className="border-b border-slate-400/15 bg-[#0E1422]/85">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-1 rounded-xl bg-[#0B0F1A] border border-slate-400/20 gap-1">
                  <button
                    type="button"
                    onClick={() => navigateTo('diamonds')}
                    className={`kg-btn-tactile inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeSection === 'diamonds'
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Gem className="w-3.5 h-3.5" />
                    <span>Packs Diamants</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('primeshop')}
                    className={`kg-btn-tactile inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeSection === 'primeshop'
                        ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] text-[#0B0F1A]'
                        : 'text-[#FF9500] hover:bg-[#FF6B00]/10'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>Boutique Prime 2 &amp; 3</span>
                  </button>
                </div>

                {usableTickets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => navigateTo('profile')}
                    className="kg-btn-tactile text-xs text-[#FF9500] hover:underline font-medium cursor-pointer"
                  >
                    {usableTickets.length} ticket(s) 2 usages actif(s) (jusqu’à -{bestTicket?.discountPercent}%)
                  </button>
                )}
              </div>
            </div>
          )}

          {activeSection === 'diamonds' && (
            <>
              <HeroSection
                settings={settings}
                announcements={announcements}
                userPrimeLevel={profile?.primeLevel || 0}
                apkConfig={apkConfig}
                onExploreDiamonds={() => {
                  document.getElementById('catalogue-diamants')?.scrollIntoView({ behavior: 'smooth' });
                }}
                onOpenPrimeShop={() => navigateTo('primeshop')}
              />

              <div id="catalogue-diamants">
                <DiamondsSection
                  packs={packs}
                  settings={settings}
                  userPrimeLevel={profile?.primeLevel || 0}
                  activeTicketsCount={usableTickets.length}
                  bestTicket={bestTicket}
                  targetFreeFireUid={targetFreeFireUid}
                  onTargetUidChange={handleTargetUidChange}
                  verifiedPlayer={verifiedPlayer}
                  onVerifiedPlayerChange={setVerifiedPlayer}
                  onAddToCart={handleAddPackToCart}
                />
              </div>

              {/* Weekly Leaderboard Podium Preview */}
              <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 border-t border-slate-400/15">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-[#FF9500] font-semibold inline-flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>Compétition hebdomadaire</span>
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#F4F6FA]">
                      Podium de la Semaine
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('leaderboard')}
                    className="kg-btn-tactile group inline-flex items-center gap-2 text-xs font-semibold text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    <span>Voir le classement complet</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                  </button>
                </div>

                {topThreeLeaderboard.length === 0 ? (
                  <div className="kg-panel rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-sm text-slate-400">
                      Soyez le premier joueur classé cette semaine en effectuant une recharge ou l’achat d’un compte.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateTo('leaderboard')}
                      className="kg-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer shrink-0"
                    >
                      Ouvrir le classement
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {topThreeLeaderboard.map((entry, idx) => (
                      <div
                        key={entry.userId}
                        className={`kg-card rounded-2xl p-5 flex items-center justify-between gap-4 ${
                          idx === 0 ? 'border-[#FF8A00]/50' : ''
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <span className="font-mono-num text-xs text-[#38BDF8] font-semibold">
                            #{idx + 1} · {entry.ordersCount} commande{entry.ordersCount > 1 ? 's' : ''}
                          </span>
                          <p className="font-display text-base font-semibold text-[#F4F6FA] truncate">
                            {entry.displayName}
                          </p>
                          <p className="font-mono-num text-sm font-bold text-[#FF9500]">
                            {formatMoney(entry.weeklySpent, settings.currencySymbol)}
                          </p>
                        </div>
                        <PrimeDiamondLogo level={entry.primeLevel} size="sm" />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {activeSection === 'primeshop' && (
            <PrimeShopSection
              config={primeShopConfig}
              passes={primePasses}
              settings={settings}
              user={user}
              profile={profile}
              onRequireAuth={handleSignIn}
              onAddDrawToCart={handleAddPrimeDrawToCart}
              onClaimCompleted={refreshUserProfile}
            />
          )}

          {activeSection === 'accounts' && (
            <AccountsMarketplace
              accounts={accounts}
              settings={settings}
              user={user}
              userDisplayName={profile?.displayName || user?.displayName || 'Joueur'}
              userPrimeLevel={profile?.primeLevel || 0}
              onAddToCart={handleAddAccountToCart}
              onRequireAuth={handleSignIn}
            />
          )}

          {activeSection === 'tournaments' && (
            <TournamentsSection
              tournaments={tournaments}
              myRegistrations={myTournamentRegistrations}
              settings={settings}
              user={user}
              profile={profile}
              onJoinTournament={handleAddTournamentToCart}
              onRequireAuth={handleSignIn}
              onRegistrationUpdated={refreshUserProfile}
            />
          )}

          {activeSection === 'sensi' && <SensiSection />}

          {activeSection === 'leaderboard' && (
            <LeaderboardSection
              entries={leaderboard}
              settings={settings}
              currentUid={user?.uid}
              loading={loadingLeaderboard}
              onRefresh={loadLeaderboard}
            />
          )}

          {activeSection === 'profile' && (
            <UserProfileSection
              user={user}
              profile={profile}
              isAdmin={isAdmin}
              settings={settings}
              accounts={accounts}
              discountTickets={discountTickets}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onProfileUpdated={async () => {
                await refreshUserProfile();
                await loadLeaderboard();
              }}
              onOpenAccountsMarketplace={() => navigateTo('accounts')}
              onOpenPrimeShop={() => navigateTo('primeshop')}
            />
          )}

          {activeSection === 'admin' && (
            <AdminPortal
              user={user}
              isAdmin={isAdmin}
              isSeeded={isSeeded}
              settings={settings}
              packs={packs}
              accounts={accounts}
              announcements={announcements}
              tournaments={tournaments}
              primeShopConfig={primeShopConfig}
              primePasses={primePasses}
              leaderboardCount={leaderboard.length}
              apkConfig={apkConfig}
              onApkConfigUpdated={setApkConfig}
              onSignIn={handleSignIn}
              onAdminUnlocked={async () => {
                if (user) {
                  setIsAdmin(await checkIsAdmin(user));
                }
              }}
            />
          )}
        </main>

        <footer className="border-t border-slate-400/15 bg-[#0B0F1A] pt-8 pb-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <span>
              © {new Date().getFullYear()} {settings.storeName} · Tous droits réservés
            </span>
            <div className="flex items-center gap-6">
              <span>Support : {settings.contactEmail}</span>
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="kg-btn-tactile hover:text-[#F4F6FA] cursor-pointer"
              >
                Espace Personnel
              </button>
            </div>
          </div>
        </footer>

        <BottomNavBar activeSection={activeSection} onNavigate={navigateTo} />

        <CartDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          cart={cart}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={(id) => setCart((p) => p.filter((i) => i.id !== id))}
          onClearCart={() => setCart([])}
          settings={settings}
          user={user}
          profile={profile}
          discountTickets={discountTickets}
          primePasses={primePasses}
          targetFreeFireUid={targetFreeFireUid}
          onTargetUidChange={handleTargetUidChange}
          verifiedPlayer={verifiedPlayer}
          onVerifiedPlayerChange={setVerifiedPlayer}
          onRequireAuth={handleSignIn}
          onOrderSuccess={async () => {
            await refreshUserProfile();
            await loadLeaderboard();
          }}
          onOpenTournaments={() => {
            setCartOpen(false);
            navigateTo('tournaments');
          }}
        />
        <DrkChat
          context={JSON.stringify({
            support: settings.contactEmail,
            devise: settings.currencySymbol,
            packs,
            tournois: tournaments,
            prime: primeShopConfig,
          }).slice(0, 12000)}
        />
        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}

