import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Database,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Megaphone,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Smartphone,
  Swords,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { OWNER_EMAIL } from '../firebase';
import {
  formatMoney,
  maskEmail,
  type AccountForSale,
  type AdminMember,
  type Announcement,
  type DiamondPack,
  type Order,
  type PrimePass,
  type PrimeShopConfig,
  type SiteSettings,
  type Tournament,
  type UserProfile,
} from '../types';
import {
  applyDefaultCfaCatalog,
  createOrUpdateAccountListing,
  deleteAccountListing,
  deleteAnnouncement,
  deleteApkConfig,
  deleteDiamondPack,
  fetchAdminsList,
  fetchAllOrdersForAdmin,
  fetchAllRegisteredUsersForAdmin,
  getAdminAccessCode,
  saveAnnouncement,
  saveApkExternalUrl,
  saveDiamondPack,
  saveSiteSettings,
  seedInitialCatalogIfEmpty,
  unlockAdminAccess,
  updateAdminAccessCode,
  updateOrderStatus,
  uploadApkFile,
  uploadImageFile,
  type ApkConfig,
} from '../services/storeService';
import { AdminTournamentsTab } from './AdminTournamentsTab';
import { AdminPrimeShopTab } from './AdminPrimeShopTab';
import { PrimeDiamondLogo } from './PrimeDiamondLogo';

interface AdminPortalProps {
  user: User | null;
  isAdmin: boolean;
  isSeeded: boolean;
  settings: SiteSettings;
  packs: DiamondPack[];
  accounts: AccountForSale[];
  announcements: Announcement[];
  tournaments: Tournament[];
  primeShopConfig: PrimeShopConfig;
  primePasses: PrimePass[];
  leaderboardCount: number;
  apkConfig?: ApkConfig | null;
  onApkConfigUpdated?: (next: ApkConfig) => void;
  onSignIn: () => Promise<void>;
  onAdminUnlocked: () => Promise<void>;
}

type AdminTab =
  | 'site'
  | 'announcements'
  | 'accounts'
  | 'packs'
  | 'tournaments'
  | 'prime_shop'
  | 'profiles'
  | 'orders';
type OrderFilter = 'all' | 'pending' | 'completed' | 'cancelled';

export const AdminPortal: React.FC<AdminPortalProps> = ({
  user,
  isAdmin,
  isSeeded,
  settings,
  packs,
  accounts,
  announcements,
  tournaments,
  primeShopConfig,
  primePasses,
  leaderboardCount,
  apkConfig,
  onApkConfigUpdated,
  onSignIn,
  onAdminUnlocked,
}) => {
  const [unlockedInSession, setUnlockedInSession] = useState(
    () => sessionStorage.getItem('leroi_admin_unlocked') === '1'
  );
  const [codeInput, setCodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const [tab, setTab] = useState<AdminTab>('site');
  const [feedback, setFeedback] = useState('');

  // Site settings form state
  const [siteForm, setSiteForm] = useState<SiteSettings>(settings);
  const [adminCodeInput, setAdminCodeInput] = useState('');
  const [savingSite, setSavingSite] = useState(false);

  // Quick Change Admin Code modal / owner lock-screen reset state
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [newAdminCode, setNewAdminCode] = useState('');
  const [savingCode, setSavingCode] = useState(false);
  const [ownerResetMode, setOwnerResetMode] = useState(false);
  const [ownerNewCode, setOwnerNewCode] = useState('');

  // Announcement form state
  const [editingAnnId, setEditingAnnId] = useState<string | undefined>(undefined);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCategory, setAnnCategory] = useState<'promo' | 'nouveaute' | 'info'>('promo');
  const [annImageUrl, setAnnImageUrl] = useState('');
  const [annActive, setAnnActive] = useState(true);

  // Account form state (admin official or editing existing)
  const [editingAccId, setEditingAccId] = useState<string | undefined>(undefined);
  const [accTitle, setAccTitle] = useState('');
  const [accDesc, setAccDesc] = useState('');
  const [accRank, setAccRank] = useState('Grandmaster');
  const [accLevel, setAccLevel] = useState(75);
  const [accBundles, setAccBundles] = useState(300);
  const [accEvo, setAccEvo] = useState(5);
  const [accPrice, setAccPrice] = useState(40000);
  const [accStatus, setAccStatus] = useState<'available' | 'sold'>('available');
  const [accPhotos, setAccPhotos] = useState<string[]>([]);
  const [accPhotoUrl, setAccPhotoUrl] = useState('');

  // Pack form state
  const [editingPackId, setEditingPackId] = useState<string | undefined>(undefined);
  const [packTitle, setPackTitle] = useState('');
  const [packDiamonds, setPackDiamonds] = useState(1060);
  const [packBonus, setPackBonus] = useState(106);
  const [packPrice, setPackPrice] = useState(10000);
  const [packImageUrl, setPackImageUrl] = useState('/src/assets/images/pack_diamonds_cyber_1796590825581.jpg');
  const [packFeatured, setPackFeatured] = useState(false);
  const [packActive, setPackActive] = useState(true);
  const [packSort, setPackSort] = useState(1);

  // Orders, Registered Profiles & Staff lists
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [staffList, setStaffList] = useState<AdminMember[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Android APK distribution state
  const [apkExternalUrl, setApkExternalUrl] = useState(apkConfig?.externalUrl || '');
  const [apkVersion, setApkVersion] = useState(apkConfig?.version || '1.0.0');
  const [apkNotes, setApkNotes] = useState(apkConfig?.notes || '');
  const [uploadingApk, setUploadingApk] = useState(false);
  const [savingApkLink, setSavingApkLink] = useState(false);

  useEffect(() => {
    setSiteForm(settings);
  }, [settings]);

  useEffect(() => {
    if (!apkConfig) return;
    if (apkConfig.externalUrl) setApkExternalUrl(apkConfig.externalUrl);
    if (apkConfig.version) setApkVersion(apkConfig.version);
    setApkNotes(apkConfig.notes || '');
  }, [apkConfig]);

  const loadAdminOperationalData = async () => {
    setRefreshingOrders(true);
    try {
      const [ordersRes, staffRes, usersRes] = await Promise.all([
        fetchAllOrdersForAdmin(),
        fetchAdminsList(),
        fetchAllRegisteredUsersForAdmin(),
      ]);
      setOrders(ordersRes);
      setStaffList(staffRes);
      setRegisteredUsers(usersRes);
    } catch (err) {
      console.error(err);
    } finally {
      setRefreshingOrders(false);
    }
  };

  useEffect(() => {
    if (!isAdmin || !unlockedInSession) return;
    getAdminAccessCode()
      .then((c) => {
        if (c) setAdminCodeInput(c);
      })
      .catch(console.error);
    void loadAdminOperationalData();
  }, [isAdmin, unlockedInSession]);

  const kpis = useMemo(() => {
    const totalRevenue = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.finalPrice, 0);
    const pendingOrders = orders.filter((o) => o.status === 'pending').length;
    const availableAdminAcc = accounts.filter((a) => a.status === 'available' && a.sellerType === 'admin').length;
    const availableUserAcc = accounts.filter((a) => a.status === 'available' && a.sellerType === 'user').length;
    return {
      totalRevenue,
      pendingOrders,
      availableTotal: availableAdminAcc + availableUserAcc,
      availableAdminAcc,
      availableUserAcc,
    };
  }, [orders, accounts]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderFilter);
  }, [orders, orderFilter]);

  const filteredRegisteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return registeredUsers;
    return registeredUsers.filter(
      (u) =>
        (u.displayName || '').toLowerCase().includes(q) ||
        maskEmail(u.email).toLowerCase().includes(q) ||
        (u.freeFireUid || '').toLowerCase().includes(q)
    );
  }, [registeredUsers, userSearch]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await onSignIn();
      return;
    }
    setAuthError('');
    setUnlocking(true);
    try {
      await unlockAdminAccess(user, codeInput);
      await seedInitialCatalogIfEmpty(user);
      sessionStorage.setItem('leroi_admin_unlocked', '1');
      setUnlockedInSession(true);
      await onAdminUnlocked();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Code administrateur invalide.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleLock = () => {
    sessionStorage.removeItem('leroi_admin_unlocked');
    setUnlockedInSession(false);
    setCodeInput('');
  };

  const handleUpload = async (file: File, onUrl: (url: string) => void) => {
    setUploadingPhoto(true);
    setFeedback('');
    try {
      const url = await uploadImageFile(file);
      onUrl(url);
      setFeedback('Photo importée avec succès.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur import image.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Staff Lock Screen
  if (!user || !isAdmin || !unlockedInSession) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-6 py-16">
        <div className="kg-panel rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#FF6B00]/15 border border-[#FF6B00]/35 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-[#FF9500]" />
            </div>
            <div>
              <p className="text-xs text-[#38BDF8] font-medium">Accès restreint entreprise</p>
              <h2 className="font-display text-xl font-bold text-[#F4F6FA]">
                Espace Personnel & Admin
              </h2>
            </div>
          </div>

          <p className="text-sm text-slate-400 leading-relaxed">
            Cet espace permet au personnel de Leroi Store de gérer la base de données du site, les comptes à vendre, les photos et les annonces. Entrez votre code administrateur pour déverrouiller.
          </p>

          {!user ? (
            <button
              type="button"
              onClick={onSignIn}
              className="kg-btn-primary w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Connexion Google requise avant saisie du code</span>
            </button>
          ) : (
            <div className="space-y-4">
              {authError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {authError}
                </div>
              )}

              {!ownerResetMode ? (
                <form onSubmit={handleUnlock} className="space-y-4">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">
                      Compte connecté : <span className="text-[#F4F6FA]">{user.email}</span>
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value)}
                        placeholder="Entrez le code admin de l'entreprise"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={unlocking}
                    className="kg-btn-primary w-full py-3 text-sm disabled:opacity-50 cursor-pointer"
                  >
                    {unlocking ? 'Vérification...' : "Déverrouiller l'espace Admin"}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setAuthError('');
                    setUnlocking(true);
                    try {
                      await updateAdminAccessCode(ownerNewCode, user.uid);
                      await unlockAdminAccess(user, ownerNewCode);
                      await seedInitialCatalogIfEmpty(user);
                      sessionStorage.setItem('leroi_admin_unlocked', '1');
                      setUnlockedInSession(true);
                      setOwnerResetMode(false);
                      setOwnerNewCode('');
                      await onAdminUnlocked();
                    } catch (err) {
                      setAuthError(
                        err instanceof Error ? err.message : 'Impossible de modifier le code.'
                      );
                    } finally {
                      setUnlocking(false);
                    }
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">
                      Nouveau code admin (Propriétaire : {user.email})
                    </label>
                    <input
                      type="text"
                      required
                      minLength={4}
                      maxLength={64}
                      value={ownerNewCode}
                      onChange={(e) => setOwnerNewCode(e.target.value)}
                      placeholder="Entrez votre nouveau code (min. 4 caractères)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#FF9500] focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setOwnerResetMode(false)}
                      className="kg-btn-tactile px-4 py-2.5 rounded-xl border border-slate-400/20 text-xs text-slate-300 cursor-pointer"
                    >
                      Retour
                    </button>
                    <button
                      type="submit"
                      disabled={unlocking}
                      className="kg-btn-primary flex-1 py-2.5 text-sm cursor-pointer"
                    >
                      {unlocking ? 'Enregistrement...' : 'Enregistrer et déverrouiller'}
                    </button>
                  </div>
                </form>
              )}

              {user.email === OWNER_EMAIL && user.emailVerified && !ownerResetMode && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthError('');
                    setOwnerResetMode(true);
                  }}
                  className="kg-btn-tactile w-full text-center text-xs text-[#FF9500] hover:underline pt-1 cursor-pointer"
                >
                  Propriétaire : définir ou changer le code admin directement
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    );
  }

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSite(true);
    setFeedback('');
    try {
      await saveSiteSettings(siteForm, user.uid);
      if (adminCodeInput.trim().length >= 4) {
        await updateAdminAccessCode(adminCodeInput, user.uid);
      }
      setFeedback('Configuration du site et code admin mis à jour.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSavingSite(false);
    }
  };

  const handleSaveAnn = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    try {
      await saveAnnouncement(
        {
          title: annTitle,
          body: annBody,
          category: annCategory,
          imageUrl: annImageUrl,
          active: annActive,
        },
        user.uid,
        editingAnnId
      );
      setEditingAnnId(undefined);
      setAnnTitle('');
      setAnnBody('');
      setAnnImageUrl('');
      setAnnActive(true);
      setFeedback('Annonce enregistrée et publiée.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur annonce.');
    }
  };

  const handleSaveAcc = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const photos =
      accPhotos.length > 0
        ? accPhotos
        : ['/src/assets/images/account_grandmaster_bundle_1796589569919.jpg'];
    try {
      await createOrUpdateAccountListing({
        accountId: editingAccId,
        sellerType: 'admin',
        user,
        sellerName: 'Leroi Store Officiel',
        title: accTitle,
        description: accDesc,
        rank: accRank,
        level: accLevel,
        bundlesCount: accBundles,
        evoGunsCount: accEvo,
        price: accPrice,
        photoUrls: photos,
        status: accStatus,
      });
      setEditingAccId(undefined);
      setAccTitle('');
      setAccDesc('');
      setAccPhotos([]);
      setAccStatus('available');
      setFeedback('Compte et photos enregistrés dans la boutique.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur compte.');
    }
  };

  const handleSavePack = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    try {
      await saveDiamondPack(
        {
          title: packTitle,
          diamonds: packDiamonds,
          bonusDiamonds: packBonus,
          price: packPrice,
          imageUrl: packImageUrl || '/src/assets/images/pack_diamonds_cyber_1796590825581.jpg',
          featured: packFeatured,
          active: packActive,
          sortOrder: packSort,
        },
        editingPackId
      );
      setEditingPackId(undefined);
      setPackTitle('');
      setFeedback('Pack diamants mis à jour.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur pack.');
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: 'pending' | 'completed' | 'cancelled') => {
    try {
      await updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur mise à jour commande.');
    }
  };

  const handleSeedNow = async () => {
    try {
      await seedInitialCatalogIfEmpty(user);
      setFeedback('Base de données initialisée avec les packs et comptes par défaut.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur initialisation.');
    }
  };

  const handleConvertToCfa = async () => {
    try {
      await applyDefaultCfaCatalog(user);
      setFeedback('Catalogue et paramètres convertis en FCFA.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur conversion FCFA.');
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-400/15 pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#38BDF8] font-medium">
            <Shield className="w-3.5 h-3.5" />
            <span>Session Personnel Authentifiée · {user.email}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F6FA]">
            Console d’Administration Leroi Store
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isSeeded && (
            <button
              type="button"
              onClick={handleSeedNow}
              className="kg-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Initialiser le catalogue</span>
            </button>
          )}
          {isSeeded && !settings.currencySymbol.toLowerCase().includes('cfa') && (
            <button
              type="button"
              onClick={handleConvertToCfa}
              className="kg-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Passer les prix en FCFA</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setNewAdminCode(adminCodeInput);
              setShowCodeModal(true);
            }}
            className="kg-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#FF9500] border-[#FF8A00]/40 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Changer le code admin</span>
          </button>
          <button
            type="button"
            onClick={handleLock}
            className="kg-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Verrouiller</span>
          </button>
        </div>
      </div>

      {/* 4-KPI Command Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="kg-panel rounded-2xl p-4 space-y-1">
          <p className="text-xs text-slate-400">Chiffre d’affaires total</p>
          <p className="font-mono-num text-xl font-bold text-[#FF9500]">
            {formatMoney(kpis.totalRevenue, settings.currencySymbol)}
          </p>
        </div>
        <div className="kg-panel rounded-2xl p-4 space-y-1">
          <p className="text-xs text-slate-400">Commandes en attente</p>
          <p className="font-mono-num text-xl font-bold text-[#38BDF8]">
            {kpis.pendingOrders}
            <span className="text-xs font-normal text-slate-400 ml-2">
              / {orders.length} total
            </span>
          </p>
        </div>
        <div className="kg-panel rounded-2xl p-4 space-y-1">
          <p className="text-xs text-slate-400">Comptes disponibles</p>
          <p className="font-mono-num text-xl font-bold text-[#F4F6FA]">
            {kpis.availableTotal}
            <span className="text-xs font-normal text-slate-400 ml-2">
              ({kpis.availableAdminAcc} Admin · {kpis.availableUserAcc} Joueurs)
            </span>
          </p>
        </div>
        <div className="kg-panel rounded-2xl p-4 space-y-1">
          <p className="text-xs text-slate-400">Joueurs classés (semaine)</p>
          <p className="font-mono-num text-xl font-bold text-[#F4F6FA]">
            {leaderboardCount}
            <span className="text-xs font-normal text-slate-400 ml-2">
              · {announcements.filter((a) => a.active).length} annonce(s)
            </span>
          </p>
        </div>
      </div>

      {showCodeModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="kg-panel rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-400/15 pb-3">
              <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
                Changer le code d’accès Admin
              </h3>
              <button
                type="button"
                onClick={() => setShowCodeModal(false)}
                className="kg-btn-tactile p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingCode(true);
                setFeedback('');
                try {
                  await updateAdminAccessCode(newAdminCode, user.uid);
                  setAdminCodeInput(newAdminCode.trim());
                  setShowCodeModal(false);
                  setFeedback('Nouveau code admin enregistré avec succès.');
                } catch (err) {
                  setFeedback(
                    err instanceof Error ? err.message : 'Erreur lors de la mise à jour du code.'
                  );
                } finally {
                  setSavingCode(false);
                }
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Nouveau code admin du personnel (minimum 4 caractères)
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={64}
                  value={newAdminCode}
                  onChange={(e) => setNewAdminCode(e.target.value)}
                  placeholder="Entrez le nouveau code"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#FF9500] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCodeModal(false)}
                  className="kg-btn-tactile px-4 py-2 rounded-xl border border-slate-400/20 text-xs text-slate-300 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingCode}
                  className="kg-btn-primary px-5 py-2 text-sm cursor-pointer"
                >
                  {savingCode ? 'Enregistrement...' : 'Valider le nouveau code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Navigation Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl kg-panel w-fit">
        {(
          [
            { id: 'site', label: 'Infos du site & Prime', icon: Settings },
            { id: 'announcements', label: 'Annonces', icon: Megaphone },
            { id: 'accounts', label: 'Comptes & Photos', icon: Plus },
            { id: 'packs', label: 'Packs Diamants', icon: Package },
            { id: 'tournaments', label: 'Tournois Samedi', icon: Swords },
            { id: 'prime_shop', label: 'Boutique Prime 2–3 & Tickets', icon: Crown },
            { id: 'profiles', label: `Profils inscrits (${registeredUsers.length})`, icon: UserCheck },
            { id: 'orders', label: 'Commandes & Équipe', icon: Users },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`kg-btn-tactile inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#FF6B00]/10 border border-[#FF6B00]/40 text-xs text-[#FF9500] flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback('')} className="kg-btn-tactile cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: SITE INFO & PRIME */}
      {tab === 'site' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveSite}
            className="kg-panel rounded-2xl p-6 space-y-6"
          >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Nom de la boutique</label>
              <input
                type="text"
                required
                maxLength={60}
                value={siteForm.storeName}
                onChange={(e) => setSiteForm({ ...siteForm, storeName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Devise (FCFA / € / $)</label>
              <input
                type="text"
                required
                maxLength={10}
                value={siteForm.currencySymbol}
                onChange={(e) => setSiteForm({ ...siteForm, currencySymbol: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-300 mb-1.5">Titre principal (Hero)</label>
              <input
                type="text"
                required
                maxLength={120}
                value={siteForm.heroTitle}
                onChange={(e) => setSiteForm({ ...siteForm, heroTitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-300 mb-1.5">Sous-titre Hero</label>
              <textarea
                rows={2}
                maxLength={260}
                value={siteForm.heroSubtitle}
                onChange={(e) => setSiteForm({ ...siteForm, heroSubtitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-300 mb-1.5">Bandeau d’annonce en haut du site</label>
              <input
                type="text"
                maxLength={200}
                value={siteForm.bannerNotice}
                onChange={(e) => setSiteForm({ ...siteForm, bannerNotice: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
            <div className="md:col-span-2 space-y-2">
              <label className="block text-xs text-slate-300">Photo bannière Hero</label>
              <div className="flex flex-wrap gap-3">
                <input
                  type="text"
                  maxLength={500}
                  value={siteForm.heroImageUrl}
                  onChange={(e) => setSiteForm({ ...siteForm, heroImageUrl: e.target.value })}
                  className="flex-1 min-w-[240px] px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA]"
                />
                <label className="kg-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#FF9500]" />
                  <span>{uploadingPhoto ? 'Import...' : 'Changer la photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUpload(f, (url) => setSiteForm({ ...siteForm, heroImageUrl: url }));
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-400/15 space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-[#F4F6FA]">
                Seuils Prime (Diamant Doré) & Tickets de réduction (2 usages)
              </h3>
              <p className="text-xs text-slate-400">
                Chaque palier Prime débloque automatiquement un ticket de réduction valable 2 fois (remplace les anciennes réductions permanentes).
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Seuil Prime 1</label>
                <input
                  type="number"
                  min={0}
                  value={siteForm.prime1Threshold}
                  onChange={(e) => setSiteForm({ ...siteForm, prime1Threshold: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Seuil Prime 2</label>
                <input
                  type="number"
                  min={0}
                  value={siteForm.prime2Threshold}
                  onChange={(e) => setSiteForm({ ...siteForm, prime2Threshold: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Seuil Prime 3</label>
                <input
                  type="number"
                  min={0}
                  value={siteForm.prime3Threshold}
                  onChange={(e) => setSiteForm({ ...siteForm, prime3Threshold: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Ticket Prime 1 (2x) %
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={siteForm.prime3DiscountLow}
                  onChange={(e) => setSiteForm({ ...siteForm, prime3DiscountLow: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Ticket Prime 2 (2x) %
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={siteForm.prime3DiscountMid}
                  onChange={(e) => setSiteForm({ ...siteForm, prime3DiscountMid: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Ticket Prime 3 (2x) %
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={siteForm.prime3DiscountHigh}
                  onChange={(e) => setSiteForm({ ...siteForm, prime3DiscountHigh: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-400/15 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Email de contact support</label>
              <input
                type="email"
                maxLength={120}
                value={siteForm.contactEmail}
                onChange={(e) => setSiteForm({ ...siteForm, contactEmail: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                Code d’accès Admin du personnel (min. 4 caractères)
              </label>
              <input
                type="text"
                minLength={4}
                maxLength={64}
                value={adminCodeInput}
                onChange={(e) => setAdminCodeInput(e.target.value)}
                placeholder="Ex: LEROI2026"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#FF9500]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSite}
              className="kg-btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{savingSite ? 'Sauvegarde...' : 'Mettre à jour le site'}</span>
            </button>
          </div>
          </form>

          {/* ANDROID APK DOWNLOAD PUBLISHING PANEL */}
          <div className="kg-panel rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-400/15 pb-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
                  <Smartphone className="w-4 h-4 text-[#FF9500]" />
                  <span>Application Mobile Android (.apk)</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
                  Téléchargement de l’APK depuis le site
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
                  Importez le fichier <span className="font-mono-num text-slate-200">.apk</span> de votre projet mobile (max 60 Mo) ou collez le lien de téléchargement direct. Un bouton <strong className="text-slate-200">« Télécharger l’APK »</strong> apparaîtra automatiquement sur la page d’accueil et dans le menu du site.
                </p>
              </div>
              <span
                className={`text-xs font-mono-num font-semibold shrink-0 ${
                  apkConfig?.available ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {apkConfig?.available
                  ? `En ligne · v${apkConfig.version || '1.0.0'}`
                  : 'Aucun APK publié'}
              </span>
            </div>

            {apkConfig?.available && apkConfig.downloadUrl && (
              <div className="p-4 rounded-xl bg-[#0B0F1A] border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold text-emerald-300">
                    APK actif : {apkConfig.fileName || 'Leroi-Store.apk'} (v{apkConfig.version || '1.0.0'})
                    {apkConfig.fileSizeBytes > 0
                      ? ` · ${(apkConfig.fileSizeBytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`
                      : ''}
                  </p>
                  <p className="text-[11px] font-mono-num text-slate-400 truncate">
                    {apkConfig.sourceType === 'file'
                      ? `${window.location.origin}${apkConfig.downloadUrl}`
                      : apkConfig.downloadUrl}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={apkConfig.downloadUrl}
                    download={apkConfig.sourceType === 'file' ? apkConfig.fileName || 'Leroi-Store.apk' : undefined}
                    target={apkConfig.sourceType === 'file' ? undefined : '_blank'}
                    rel={apkConfig.sourceType === 'file' ? undefined : 'noopener noreferrer'}
                    className="kg-btn-blue inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Tester</span>
                    {apkConfig.sourceType !== 'file' && <ExternalLink className="w-3 h-3" />}
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user) return;
                      setFeedback('');
                      try {
                        const next = await deleteApkConfig(user);
                        setApkExternalUrl('');
                        onApkConfigUpdated?.(next);
                        setFeedback("Option de téléchargement APK retirée du site.");
                      } catch (err) {
                        setFeedback(err instanceof Error ? err.message : 'Erreur suppression APK.');
                      }
                    }}
                    className="kg-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-300 border-red-500/30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Retirer</span>
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Version de l’APK</label>
                <input
                  type="text"
                  maxLength={24}
                  value={apkVersion}
                  onChange={(e) => setApkVersion(e.target.value)}
                  placeholder="1.0.0"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Note affichée aux joueurs (optionnel)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={apkNotes}
                  onChange={(e) => setApkNotes(e.target.value)}
                  placeholder="Ex: Application officielle Android Leroi Store"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
              {/* Option A: Direct .apk file upload */}
              <div className="rounded-xl bg-[#0B0F1A] border border-slate-400/15 p-4 space-y-3">
                <p className="text-xs font-semibold text-[#F4F6FA]">
                  1. Importer votre fichier .apk directement
                </p>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Sélectionnez le fichier <span className="font-mono-num">.apk</span> généré par votre projet mobile pour qu’il soit téléchargé directement depuis ce site.
                </p>
                <label className="kg-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{uploadingApk ? 'Envoi du fichier APK en cours...' : 'Choisir un fichier .apk'}</span>
                  <input
                    type="file"
                    accept=".apk,application/vnd.android.package-archive"
                    disabled={uploadingApk}
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file || !user) return;
                      setUploadingApk(true);
                      setFeedback('');
                      try {
                        const updated = await uploadApkFile(user, file, apkVersion, apkNotes);
                        onApkConfigUpdated?.(updated);
                        setFeedback(`Fichier ${updated.fileName} publié ! Le bouton de téléchargement APK est maintenant actif sur le site.`);
                      } catch (err) {
                        setFeedback(err instanceof Error ? err.message : "Erreur lors de l'envoi du fichier APK.");
                      } finally {
                        setUploadingApk(false);
                      }
                    }}
                  />
                </label>
              </div>

              {/* Option B: External APK Project / Download URL */}
              <div className="rounded-xl bg-[#0B0F1A] border border-slate-400/15 p-4 space-y-3">
                <p className="text-xs font-semibold text-[#F4F6FA]">
                  2. Ou coller le lien de votre projet / APK
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={apkExternalUrl}
                    onChange={(e) => setApkExternalUrl(e.target.value)}
                    placeholder="https://.../Leroi-Store.apk"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#12192B] border border-slate-400/20 text-xs text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                  />
                  <button
                    type="button"
                    disabled={savingApkLink}
                    onClick={async () => {
                      if (!user) return;
                      setSavingApkLink(true);
                      setFeedback('');
                      try {
                        const updated = await saveApkExternalUrl(user, {
                          externalUrl: apkExternalUrl,
                          version: apkVersion,
                          notes: apkNotes,
                        });
                        onApkConfigUpdated?.(updated);
                        setFeedback('Lien de téléchargement APK enregistré et activé sur le site.');
                      } catch (err) {
                        setFeedback(err instanceof Error ? err.message : "Erreur lors de l'enregistrement du lien APK.");
                      } finally {
                        setSavingApkLink(false);
                      }
                    }}
                    className="kg-btn-blue px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {savingApkLink ? 'Enregistrement...' : 'Publier ce lien'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Utile si votre APK est hébergé sur votre autre projet, Google Drive ou GitHub Releases.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ANNOUNCEMENTS */}
      {tab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSaveAnn}
            className="lg:col-span-5 kg-panel rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
              {editingAnnId ? "Modifier l'annonce" : 'Publier une annonce'}
            </h3>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Titre</label>
              <input
                type="text"
                required
                maxLength={100}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Ex: Arrivage comptes Sakurajima"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Catégorie</label>
              <select
                value={annCategory}
                onChange={(e) => setAnnCategory(e.target.value as 'promo' | 'nouveaute' | 'info')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
              >
                <option value="promo">Promotion</option>
                <option value="nouveaute">Nouveauté</option>
                <option value="info">Information</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Message</label>
              <textarea
                rows={3}
                required
                maxLength={500}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-slate-300">Photo d’illustration (optionnel)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={annImageUrl}
                  onChange={(e) => setAnnImageUrl(e.target.value)}
                  placeholder="URL image ou import..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA]"
                />
                <label className="kg-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#FF9500]" />
                  <span>Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUpload(f, setAnnImageUrl);
                    }}
                  />
                </label>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#F4F6FA] cursor-pointer">
              <input
                type="checkbox"
                checked={annActive}
                onChange={(e) => setAnnActive(e.target.checked)}
                className="accent-[#FF8A00]"
              />
              <span>Afficher sur la page d’accueil</span>
            </label>

            <div className="flex gap-2 pt-2">
              {editingAnnId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAnnId(undefined);
                    setAnnTitle('');
                    setAnnBody('');
                    setAnnImageUrl('');
                  }}
                  className="kg-btn-tactile px-4 py-2 rounded-xl border border-slate-400/20 text-xs text-slate-300 cursor-pointer"
                >
                  Annuler
                </button>
              )}
              <button
                type="submit"
                className="kg-btn-primary px-5 py-2.5 text-sm cursor-pointer"
              >
                {editingAnnId ? 'Enregistrer' : 'Publier'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {announcements.map((ann) => (
              <div
                key={ann.id}
                className="kg-panel rounded-2xl p-5 flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="text-[#FF9500] font-semibold">{ann.category}</span>
                    <span>·</span>
                    <span>{ann.active ? 'Visible' : 'Masquée'}</span>
                  </div>
                  <h4 className="font-display text-base font-semibold text-[#F4F6FA]">{ann.title}</h4>
                  <p className="text-sm text-slate-400">{ann.body}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAnnId(ann.id);
                      setAnnTitle(ann.title);
                      setAnnBody(ann.body);
                      setAnnCategory(ann.category);
                      setAnnImageUrl(ann.imageUrl);
                      setAnnActive(ann.active);
                    }}
                    className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAnnouncement(ann.id)}
                    className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-400 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ACCOUNTS & PHOTOS */}
      {tab === 'accounts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSaveAcc}
            className="lg:col-span-5 kg-panel rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
              {editingAccId ? 'Modifier un compte & ses photos' : 'Ajouter un compte officiel à vendre'}
            </h3>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Titre du compte</label>
              <input
                type="text"
                required
                maxLength={100}
                value={accTitle}
                onChange={(e) => setAccTitle(e.target.value)}
                placeholder="Ex: Compte Grandmaster · Full Évo"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Rang</label>
                <input
                  type="text"
                  required
                  value={accRank}
                  onChange={(e) => setAccRank(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Prix ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={accPrice}
                  onChange={(e) => setAccPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Niveau</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={accLevel}
                  onChange={(e) => setAccLevel(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Armes Évo</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={accEvo}
                  onChange={(e) => setAccEvo(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Ensembles</label>
                <input
                  type="number"
                  min={0}
                  max={2000}
                  value={accBundles}
                  onChange={(e) => setAccBundles(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Statut</label>
                <select
                  value={accStatus}
                  onChange={(e) => setAccStatus(e.target.value as 'available' | 'sold')}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
                >
                  <option value="available">Disponible</option>
                  <option value="sold">Vendu</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Description</label>
              <textarea
                rows={3}
                maxLength={600}
                value={accDesc}
                onChange={(e) => setAccDesc(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-slate-300">
                Photos du compte ({accPhotos.length}/6)
              </label>
              <div className="flex flex-wrap gap-2">
                <label className="kg-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#FF9500]" />
                  <span>{uploadingPhoto ? 'Import...' : 'Importer photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingPhoto || accPhotos.length >= 6}
                    className="hidden"
                    onChange={async (e) => {
                      const files = e.target.files;
                      if (!files) return;
                      for (const f of Array.from(files).slice(0, 6 - accPhotos.length)) {
                        await handleUpload(f, (url) =>
                          setAccPhotos((prev) => [...prev, url].slice(0, 6))
                        );
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                <div className="flex-1 flex gap-2 min-w-[160px]">
                  <input
                    type="text"
                    value={accPhotoUrl}
                    onChange={(e) => setAccPhotoUrl(e.target.value)}
                    placeholder="URL image..."
                    className="flex-1 px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (accPhotoUrl.trim() && accPhotos.length < 6) {
                        setAccPhotos((p) => [...p, accPhotoUrl.trim()]);
                        setAccPhotoUrl('');
                      }
                    }}
                    className="kg-btn-tactile px-3 py-2 rounded-xl bg-white/10 text-xs text-[#F4F6FA] cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {accPhotos.length > 0 && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {accPhotos.map((u, idx) => (
                    <div key={u + idx} className="relative aspect-square rounded-xl overflow-hidden border border-slate-400/20">
                      <img src={u} alt={`Compte ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setAccPhotos((p) => p.filter((_, i) => i !== idx))}
                        className="kg-btn-tactile absolute top-1 right-1 p-0.5 rounded bg-black/75 text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2">
              {editingAccId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAccId(undefined);
                    setAccTitle('');
                    setAccDesc('');
                    setAccPhotos([]);
                  }}
                  className="kg-btn-tactile px-4 py-2 rounded-xl border border-slate-400/20 text-xs text-slate-300 cursor-pointer"
                >
                  Annuler
                </button>
              )}
              <button
                type="submit"
                className="kg-btn-primary px-5 py-2.5 text-sm cursor-pointer"
              >
                {editingAccId ? 'Mettre à jour' : 'Ajouter à la boutique'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="kg-panel rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <img
                    src={acc.photoUrls[0]}
                    alt={acc.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-400/20"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className={acc.sellerType === 'admin' ? 'text-[#FF9500] font-semibold' : 'text-[#38BDF8] font-semibold'}>
                        {acc.sellerType === 'admin' ? 'Officiel Admin' : `Vendeur : ${acc.sellerName}`}
                      </span>
                      <span>·</span>
                      <span>{acc.status === 'sold' ? 'Vendu' : 'Disponible'}</span>
                      <span>·</span>
                      <span className="font-mono-num">{acc.photoUrls.length} photo(s)</span>
                    </div>
                    <h4 className="font-display text-sm font-semibold text-[#F4F6FA] truncate">
                      {acc.title}
                    </h4>
                    <p className="font-mono-num text-xs text-[#FF9500]">
                      {formatMoney(acc.price, settings.currencySymbol)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAccId(acc.id);
                      setAccTitle(acc.title);
                      setAccDesc(acc.description);
                      setAccRank(acc.rank);
                      setAccLevel(acc.level);
                      setAccBundles(acc.bundlesCount);
                      setAccEvo(acc.evoGunsCount);
                      setAccPrice(acc.price);
                      setAccStatus(acc.status);
                      setAccPhotos(acc.photoUrls);
                    }}
                    className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-400 hover:text-white cursor-pointer"
                    title="Modifier / Ajouter des photos"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAccountListing(acc.id)}
                    className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-400 hover:text-red-400 cursor-pointer"
                    title="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: DIAMOND PACKS */}
      {tab === 'packs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSavePack}
            className="lg:col-span-5 kg-panel rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
              {editingPackId ? 'Modifier le pack' : 'Ajouter un pack diamants'}
            </h3>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Nom du pack</label>
              <input
                type="text"
                required
                value={packTitle}
                onChange={(e) => setPackTitle(e.target.value)}
                placeholder="Ex: Pack Maître 1060"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Diamants</label>
                <input
                  type="number"
                  min={1}
                  value={packDiamonds}
                  onChange={(e) => setPackDiamonds(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Bonus</label>
                <input
                  type="number"
                  min={0}
                  value={packBonus}
                  onChange={(e) => setPackBonus(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Prix ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={packPrice}
                  onChange={(e) => setPackPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Ordre</label>
                <input
                  type="number"
                  min={0}
                  value={packSort}
                  onChange={(e) => setPackSort(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-slate-300">Illustration du pack</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={500}
                  value={packImageUrl}
                  onChange={(e) => setPackImageUrl(e.target.value)}
                  placeholder="URL image ou import..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA]"
                />
                <label className="kg-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#FF9500]" />
                  <span>{uploadingPhoto ? 'Import...' : 'Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingPhoto}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUpload(f, setPackImageUrl);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {packImageUrl && (
                <div className="aspect-[16/9] max-w-[200px] rounded-xl overflow-hidden border border-slate-400/20 bg-[#0B0F1A]">
                  <img
                    src={packImageUrl}
                    alt="Aperçu du pack"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-5">
              <label className="inline-flex items-center gap-2 text-xs text-[#F4F6FA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={packActive}
                  onChange={(e) => setPackActive(e.target.checked)}
                  className="accent-[#FF8A00]"
                />
                <span>Actif</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#F4F6FA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={packFeatured}
                  onChange={(e) => setPackFeatured(e.target.checked)}
                  className="accent-[#FF8A00]"
                />
                <span>Populaire</span>
              </label>
            </div>

            <div className="flex gap-2">
              {editingPackId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPackId(undefined);
                    setPackTitle('');
                  }}
                  className="kg-btn-tactile px-4 py-2 rounded-xl border border-slate-400/20 text-xs text-slate-300 cursor-pointer"
                >
                  Annuler
                </button>
              )}
              <button
                type="submit"
                className="kg-btn-primary px-5 py-2.5 text-sm cursor-pointer"
              >
                {editingPackId ? 'Mettre à jour' : 'Créer le pack'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {packs
              .slice()
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((p) => (
                <div
                  key={p.id}
                  className="kg-panel rounded-2xl p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={p.imageUrl}
                      alt={p.title}
                      referrerPolicy="no-referrer"
                      className="w-14 h-12 rounded-xl object-cover border border-slate-400/20 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400">
                        <span className="font-mono-num text-[#38BDF8]">{p.diamonds} +{p.bonusDiamonds}</span> ·{' '}
                        {p.active ? 'Visible' : 'Masqué'}
                      </p>
                      <h4 className="font-display text-sm font-semibold text-[#F4F6FA] truncate">{p.title}</h4>
                      <p className="font-mono-num text-xs text-[#FF9500]">
                        {formatMoney(p.price, settings.currencySymbol)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPackId(p.id);
                        setPackTitle(p.title);
                        setPackDiamonds(p.diamonds);
                        setPackBonus(p.bonusDiamonds);
                        setPackPrice(p.price);
                        setPackImageUrl(p.imageUrl);
                        setPackFeatured(p.featured);
                        setPackActive(p.active);
                        setPackSort(p.sortOrder);
                      }}
                      className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDiamondPack(p.id)}
                      className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-400 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 4B: TOURNAMENTS */}
      {tab === 'tournaments' && (
        <AdminTournamentsTab
          user={user}
          settings={settings}
          tournaments={tournaments}
          onFeedback={setFeedback}
        />
      )}

      {/* TAB 4C: PRIME 2 & 3 VIP SHOP + TICKETS */}
      {tab === 'prime_shop' && (
        <AdminPrimeShopTab
          user={user}
          settings={settings}
          primeShopConfig={primeShopConfig}
          primePasses={primePasses}
          onFeedback={setFeedback}
        />
      )}

      {/* TAB 4D: REGISTERED USER PROFILES (PSEUDO + MASKED GMAIL) */}
      {tab === 'profiles' && (
        <div className="kg-panel rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-400/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
                Comptes enregistrés ({filteredRegisteredUsers.length})
              </h3>
              <p className="text-xs text-slate-400">
                Pseudo, Gmail partiellement masqué, UID Free Fire et progression Prime de chaque compte inscrit.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Pseudo, Gmail masqué, UID..."
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadAdminOperationalData()}
                disabled={refreshingOrders}
                className="kg-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingOrders ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-400/15 text-xs text-slate-400">
                  <th className="py-3 px-5 font-medium">Pseudo</th>
                  <th className="py-3 px-5 font-medium">Gmail (masqué)</th>
                  <th className="py-3 px-5 font-medium">UID Free Fire</th>
                  <th className="py-3 px-5 font-medium">Prime</th>
                  <th className="py-3 px-5 font-medium text-right">Commandes</th>
                  <th className="py-3 px-5 font-medium text-right">Total dépensé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-400/10">
                {filteredRegisteredUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#0B0F1A] border border-slate-400/20 overflow-hidden flex items-center justify-center shrink-0">
                          {u.avatarUrl ? (
                            <img
                              src={u.avatarUrl}
                              alt={u.displayName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xs font-bold text-[#FF9500]">
                              {(u.displayName || 'J').slice(0, 1).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <span className="font-medium text-[#F4F6FA]">{u.displayName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-5 font-mono-num text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span>{maskEmail(u.email)}</span>
                      </span>
                    </td>
                    <td className="py-3 px-5 font-mono-num text-xs text-[#38BDF8]">
                      {u.freeFireUid || '—'}
                    </td>
                    <td className="py-3 px-5">
                      <PrimeDiamondLogo level={u.primeLevel} size="sm" />
                    </td>
                    <td className="py-3 px-5 text-right font-mono-num text-slate-400">
                      {u.ordersCount}
                    </td>
                    <td className="py-3 px-5 text-right font-mono-num font-semibold text-[#FF9500]">
                      {formatMoney(u.totalSpent, settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
                {filteredRegisteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                      Aucun compte enregistré trouvé.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: ORDERS & STAFF */}
      {tab === 'orders' && (
        <div className="space-y-8">
          <div className="kg-panel rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-400/15 flex flex-wrap items-center justify-between gap-4">
              <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
                Commandes Clients ({filteredOrders.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'Toutes' },
                    { id: 'pending', label: 'En attente' },
                    { id: 'completed', label: 'Livrées' },
                    { id: 'cancelled', label: 'Annulées' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setOrderFilter(item.id)}
                    className={`kg-btn-tactile px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      orderFilter === item.id
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-[#0B0F1A] border border-slate-400/20 text-slate-300 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void loadAdminOperationalData()}
                  disabled={refreshingOrders}
                  className="kg-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingOrders ? 'animate-spin' : ''}`} />
                  <span>Actualiser</span>
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-400/15 text-xs text-slate-400">
                    <th className="py-3 px-5 font-medium">Client</th>
                    <th className="py-3 px-5 font-medium">UID Free Fire</th>
                    <th className="py-3 px-5 font-medium">Article</th>
                    <th className="py-3 px-5 font-medium text-right">Montant</th>
                    <th className="py-3 px-5 font-medium">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-400/10">
                  {filteredOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 px-5 text-[#F4F6FA]">{o.userName}</td>
                      <td className="py-3 px-5 font-mono-num text-[#38BDF8]">{o.freeFireUid}</td>
                      <td className="py-3 px-5 text-slate-400">{o.itemTitle}</td>
                      <td className="py-3 px-5 text-right font-mono-num text-[#F4F6FA]">
                        {formatMoney(o.finalPrice, settings.currencySymbol)}
                        {o.discountPercent > 0 && (
                          <span className="block text-[11px] text-[#FF9500]">
                            -{o.discountPercent}% Ticket 2x
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-5">
                        <select
                          value={o.status}
                          onChange={(e) =>
                            handleOrderStatusChange(
                              o.id,
                              e.target.value as 'pending' | 'completed' | 'cancelled'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA]"
                        >
                          <option value="pending">En attente</option>
                          <option value="completed">Livrée</option>
                          <option value="cancelled">Annulée</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-slate-400">
                        Aucune commande correspondant à ce filtre.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="kg-panel rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-base font-semibold text-[#F4F6FA]">
              Personnel autorisé ({staffList.length})
            </h3>
            <div className="divide-y divide-slate-400/10 text-sm">
              {staffList.map((member) => (
                <div key={member.uid} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-[#F4F6FA] font-medium">{member.displayName}</p>
                    <p className="text-xs text-slate-400">{member.email}</p>
                  </div>
                  <span className="text-xs text-[#FF9500] font-semibold">
                    {member.role === 'owner' ? 'Propriétaire' : 'Personnel'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
