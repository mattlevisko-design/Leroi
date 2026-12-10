import React, { useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatMoney,
  type AccountForSale,
  type PrimeLevel,
  type SiteSettings,
} from '../types';
import {
  createOrUpdateAccountListing,
  deleteAccountListing,
  estimateAccountPrice,
  uploadImageFile,
  type AccountEstimateResult,
} from '../services/storeService';

interface AccountsMarketplaceProps {
  accounts: AccountForSale[];
  settings: SiteSettings;
  user: User | null;
  userDisplayName: string;
  userPrimeLevel: PrimeLevel;
  onAddToCart: (account: AccountForSale) => void;
  onRequireAuth: () => void;
}

const DEFAULT_SAMPLE_PHOTOS = [
  '/src/assets/images/account_grandmaster_bundle_1796589569919.jpg',
  '/src/assets/images/account_crimson_samurai_1796589570734.jpg',
  '/src/assets/images/account_emerald_phantom_1796589570244.jpg',
];

export const AccountsMarketplace: React.FC<AccountsMarketplaceProps> = ({
  accounts,
  settings,
  user,
  userDisplayName,
  userPrimeLevel: _userPrimeLevel,
  onAddToCart,
  onRequireAuth,
}) => {
  const [filter, setFilter] = useState<'all' | 'admin' | 'user'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'price_asc' | 'price_desc' | 'level_desc'>('recent');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const [selectedAccount, setSelectedAccount] = useState<AccountForSale | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [showSellModal, setShowSellModal] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | undefined>(undefined);

  // User sell / edit form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rank, setRank] = useState('Héroïque');
  const [level, setLevel] = useState(60);
  const [bundlesCount, setBundlesCount] = useState(120);
  const [evoGunsCount, setEvoGunsCount] = useState(3);
  const [price, setPrice] = useState(20000);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // AI Price Estimator elementary questionnaire state
  const [showEstimator, setShowEstimator] = useState(true);
  const [estPrimeLevel, setEstPrimeLevel] = useState(2);
  const [estEvoGunsMax, setEstEvoGunsMax] = useState(1);
  const [estLegendarySkins, setEstLegendarySkins] = useState(18);
  const [estSimpleSkins, setEstSimpleSkins] = useState(95);
  const [estElitePasses, setEstElitePasses] = useState(6);
  const [estExtras, setEstExtras] = useState('');
  const [estimating, setEstimating] = useState(false);
  const [estimateError, setEstimateError] = useState('');
  const [estimateResult, setEstimateResult] = useState<AccountEstimateResult | null>(null);

  const visibleAccounts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return accounts
      .filter((acc) => {
        if (filter === 'admin' && acc.sellerType !== 'admin') return false;
        if (filter === 'user' && acc.sellerType !== 'user') return false;
        if (onlyAvailable && acc.status !== 'available') return false;
        if (q) {
          const hay = `${acc.title} ${acc.rank} ${acc.description} ${acc.sellerName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        if (sortBy === 'level_desc') return b.level - a.level;
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      });
  }, [accounts, filter, onlyAvailable, searchTerm, sortBy]);

  const handleOpenCreateSell = (openEstimator = true) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setEditingAccountId(undefined);
    setTitle('');
    setDescription('');
    setRank('Héroïque');
    setLevel(60);
    setBundlesCount(120);
    setEvoGunsCount(3);
    setPrice(20000);
    setPhotoUrls([]);
    setFormError('');
    setEstimateError('');
    setEstimateResult(null);
    setShowEstimator(openEstimator);
    setShowSellModal(true);
  };

  const handleRunAiEstimate = async () => {
    setEstimateError('');
    setEstimating(true);
    try {
      const result = await estimateAccountPrice({
        primeLevel: estPrimeLevel,
        evoGunsCount,
        evoGunsMaxCount: Math.min(evoGunsCount, estEvoGunsMax),
        legendarySkinsCount: estLegendarySkins,
        simpleSkinsCount: estSimpleSkins,
        rank,
        level,
        elitePassesCount: estElitePasses,
        extras: estExtras,
      });
      setEstimateResult(result);
    } catch (err) {
      setEstimateError(
        err instanceof Error ? err.message : "Impossible d'estimer le prix avec l'IA."
      );
    } finally {
      setEstimating(false);
    }
  };

  const handleApplyEstimate = () => {
    if (!estimateResult) return;
    setPrice(estimateResult.estimatedPriceCfa);
    const totalSkins = Math.max(0, estLegendarySkins + estSimpleSkins);
    if (totalSkins > 0) {
      setBundlesCount(totalSkins);
    }
    if (!description.trim()) {
      const summaryParts = [
        `Compte Prime ${estPrimeLevel}`,
        `${evoGunsCount} arme(s) Évo (dont ${Math.min(evoGunsCount, estEvoGunsMax)} max)`,
        `${estLegendarySkins} skins légendaires`,
        `${estSimpleSkins} skins simples`,
        `${estElitePasses} passes d'élite`,
      ];
      if (estExtras.trim()) summaryParts.push(estExtras.trim());
      setDescription(summaryParts.join(' · '));
    }
  };

  const handleOpenEditOwn = (acc: AccountForSale) => {
    if (!user || acc.sellerId !== user.uid) return;
    setEditingAccountId(acc.id);
    setTitle(acc.title);
    setDescription(acc.description);
    setRank(acc.rank);
    setLevel(acc.level);
    setBundlesCount(acc.bundlesCount);
    setEvoGunsCount(acc.evoGunsCount);
    setPrice(acc.price);
    setPhotoUrls(acc.photoUrls);
    setFormError('');
    setShowSellModal(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setFormError('');
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files).slice(0, 6 - photoUrls.length)) {
        const url = await uploadImageFile(file);
        uploaded.push(url);
      }
      setPhotoUrls((prev) => [...prev, ...uploaded].slice(0, 6));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erreur lors de l'envoi de la photo.");
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddPhotoUrl = () => {
    const clean = urlInput.trim();
    if (!clean) return;
    if (photoUrls.length >= 6) return;
    setPhotoUrls((prev) => [...prev, clean]);
    setUrlInput('');
  };

  const handleSubmitUserListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError('');
    if (title.trim().length < 3) {
      setFormError('Le titre doit contenir au moins 3 caractères.');
      return;
    }
    const finalPhotos = photoUrls.length > 0 ? photoUrls : [DEFAULT_SAMPLE_PHOTOS[0]];

    setSubmitting(true);
    try {
      await createOrUpdateAccountListing({
        accountId: editingAccountId,
        sellerType: 'user',
        user,
        sellerName: userDisplayName || user.displayName || 'Joueur',
        title,
        description,
        rank,
        level,
        bundlesCount,
        evoGunsCount,
        price,
        photoUrls: finalPhotos,
      });
      setTitle('');
      setDescription('');
      setPhotoUrls([]);
      setEditingAccountId(undefined);
      setShowSellModal(false);
      setFilter('user');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Impossible de publier le compte.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOwnListing = async (acc: AccountForSale) => {
    if (!user || acc.sellerId !== user.uid) return;
    try {
      await deleteAccountListing(acc.id);
      if (selectedAccount?.id === acc.id) setSelectedAccount(null);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      {/* Header & Separated Spaces Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-400/15 pb-6">
        <div className="space-y-2">
          <p className="text-xs text-[#38BDF8] font-semibold">Boutique Officielle & Espace Utilisateurs</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F6FA]">
            Comptes Free Fire à Vendre
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Consultez les comptes certifiés par Leroi Store ou publiez et gérez vos propres annonces dans l’espace vendeurs dédié.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#12192B] border border-slate-400/20">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`kg-btn-tactile px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                filter === 'all' ? 'bg-[#2563EB] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Tous ({accounts.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('admin')}
              className={`kg-btn-tactile px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                filter === 'admin' ? 'bg-[#FF8A00] text-[#0B0F1A]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Officiel Admin
            </button>
            <button
              type="button"
              onClick={() => setFilter('user')}
              className={`kg-btn-tactile px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                filter === 'user' ? 'bg-[#F4F6FA] text-[#0B0F1A]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Espace Utilisateurs
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleOpenCreateSell(true)}
            className="kg-btn-blue group inline-flex items-center gap-1.5 px-4 py-2.5 text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 transition-transform duration-150 group-hover:scale-110" />
            <span>Estimer avec l’IA</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreateSell(true)}
            className="kg-btn-primary group inline-flex items-center gap-1.5 px-4 py-2.5 text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 transition-transform duration-150 group-hover:rotate-90" />
            <span>Vendre mon compte</span>
          </button>
        </div>
      </div>

      {/* Search & Sort Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Rechercher par rang, skin, arme Évo..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#12192B] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="accent-[#FF8A00]"
            />
            <span>Disponibles uniquement</span>
          </label>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3.5 py-2.5 rounded-xl bg-[#12192B] border border-slate-400/20 text-xs text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
          >
            <option value="recent">Plus récents</option>
            <option value="price_asc">Prix croissant</option>
            <option value="price_desc">Prix décroissant</option>
            <option value="level_desc">Niveau le plus élevé</option>
          </select>
        </div>
      </div>

      {/* Grid of Accounts */}
      {visibleAccounts.length === 0 ? (
        <div className="kg-panel rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-400">
            {filter === 'user'
              ? 'Aucun compte utilisateur ne correspond à votre recherche.'
              : 'Aucun compte disponible avec ces critères.'}
          </p>
          {filter === 'user' && (
            <button
              type="button"
              onClick={() => handleOpenCreateSell(true)}
              className="kg-btn-primary px-5 py-2.5 text-xs cursor-pointer"
            >
              Publier un compte
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleAccounts.map((acc) => {
            const isSold = acc.status === 'sold';
            const isOwn = Boolean(user && acc.sellerId === user.uid && acc.sellerType === 'user');

            return (
              <article
                key={acc.id}
                className="kg-card rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAccount(acc);
                      setPhotoIndex(0);
                    }}
                    className="w-full aspect-[4/3] bg-[#0B0F1A] relative overflow-hidden border-b border-slate-400/15 block text-left cursor-pointer group"
                  >
                    <img
                      src={acc.photoUrls[0] || DEFAULT_SAMPLE_PHOTOS[0]}
                      alt={acc.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F1A]/90 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-[#F4F6FA]">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        {acc.sellerType === 'admin' ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5 text-[#FF9500]" />
                            <span className="text-[#FF9500]">Certifié Leroi</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
                            <span className="text-[#38BDF8]">Vendeur : {acc.sellerName}</span>
                          </>
                        )}
                      </span>
                      <span className="font-mono-num text-slate-300">
                        {acc.photoUrls.length} photo{acc.photoUrls.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  </button>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="text-[#F4F6FA] font-medium">{acc.rank}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">Niv. {acc.level}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{acc.evoGunsCount} Évo</span>
                      {isSold && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-red-400 font-medium">Vendu</span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-semibold text-[#F4F6FA] leading-snug">
                      {acc.title}
                    </h3>

                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {acc.description || `${acc.bundlesCount} ensembles inclus · Compte vérifié`}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 flex items-center justify-between gap-3 border-t border-slate-400/10">
                  <div>
                    <p className="font-mono-num text-lg font-bold text-[#F4F6FA]">
                      {formatMoney(acc.price, settings.currencySymbol)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {isOwn && !isSold && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenEditOwn(acc)}
                          className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-300 hover:text-[#38BDF8] hover:border-[#38BDF8]/50 cursor-pointer"
                          title="Modifier mon annonce / photos"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOwnListing(acc)}
                          className="kg-btn-tactile p-2 rounded-xl border border-slate-400/20 text-slate-300 hover:text-red-400 hover:border-red-400/40 cursor-pointer"
                          title="Supprimer mon annonce"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={isSold}
                      onClick={() => onAddToCart(acc)}
                      className={`px-4 py-2 text-xs whitespace-nowrap shrink-0 ${
                        isSold
                          ? 'rounded-xl bg-white/5 text-slate-400 cursor-not-allowed'
                          : 'kg-btn-primary cursor-pointer'
                      }`}
                    >
                      {isSold ? 'Vendu' : 'Acheter'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Account Detail & Photo Gallery Modal */}
      {selectedAccount && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="kg-panel rounded-2xl max-w-3xl w-full overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-400/15">
              <div className="flex items-center gap-2 text-xs text-[#FF9500] font-semibold">
                <span>
                  {selectedAccount.sellerType === 'admin'
                    ? 'Compte Certifié Leroi Store'
                    : `Annonce Vendeur · ${selectedAccount.sellerName}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAccount(null)}
                className="kg-btn-tactile p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[320px] bg-[#0B0F1A]">
                <img
                  src={selectedAccount.photoUrls[photoIndex] || DEFAULT_SAMPLE_PHOTOS[0]}
                  alt={selectedAccount.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {selectedAccount.photoUrls.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoIndex((i) =>
                          i === 0 ? selectedAccount.photoUrls.length - 1 : i - 1
                        )
                      }
                      className="kg-btn-tactile absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 text-white hover:bg-black/90 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoIndex((i) => (i + 1) % selectedAccount.photoUrls.length)
                      }
                      className="kg-btn-tactile absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 text-white hover:bg-black/90 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              <div className="p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <h3 className="font-display text-xl font-bold text-[#F4F6FA]">
                    {selectedAccount.title}
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs bg-[#0B0F1A] border border-slate-400/15 rounded-xl p-3">
                    <div>
                      <span className="text-slate-400">Rang :</span>{' '}
                      <span className="text-[#F4F6FA] font-medium">{selectedAccount.rank}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Niveau :</span>{' '}
                      <span className="font-mono-num text-[#F4F6FA]">{selectedAccount.level}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Ensembles :</span>{' '}
                      <span className="font-mono-num text-[#F4F6FA]">{selectedAccount.bundlesCount}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Armes Évo :</span>{' '}
                      <span className="font-mono-num text-[#F4F6FA]">{selectedAccount.evoGunsCount}</span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {selectedAccount.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-400/15 flex items-center justify-between">
                  <p className="font-mono-num text-2xl font-bold text-[#FF9500]">
                    {formatMoney(selectedAccount.price, settings.currencySymbol)}
                  </p>
                  <button
                    type="button"
                    disabled={selectedAccount.status === 'sold'}
                    onClick={() => {
                      onAddToCart(selectedAccount);
                      setSelectedAccount(null);
                    }}
                    className={`px-5 py-2.5 text-sm ${
                      selectedAccount.status === 'sold'
                        ? 'rounded-xl bg-white/5 text-slate-400 cursor-not-allowed'
                        : 'kg-btn-primary cursor-pointer'
                    }`}
                  >
                    {selectedAccount.status === 'sold' ? 'Déjà vendu' : 'Ajouter au panier'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* User Create / Edit Sell Account Modal */}
      {showSellModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="kg-panel rounded-2xl max-w-2xl w-full p-6 space-y-5 my-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-400/15 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F4F6FA]">
                  {editingAccountId ? 'Modifier mon compte en vente' : 'Publier un compte Free Fire'}
                </h3>
                <p className="text-xs text-slate-400">
                  Estimation IA du prix + mise en ligne avec jusqu’à 6 photos
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSellModal(false)}
                className="kg-btn-tactile p-1.5 rounded-xl text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* AI Price Estimator Questionnaire */}
            <div className="rounded-2xl bg-[#0B0F1A] border border-[#38BDF8]/30 p-4 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  <div>
                    <p className="font-display text-sm font-bold text-[#F4F6FA]">
                      Estimation IA du prix du compte
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Répondez à ces questions élémentaires pour obtenir une valeur réaliste en {settings.currencySymbol}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEstimator((v) => !v)}
                  className="kg-btn-tactile text-xs font-semibold text-[#38BDF8] hover:underline shrink-0 cursor-pointer"
                >
                  {showEstimator ? 'Masquer' : 'Afficher'}
                </button>
              </div>

              {showEstimator && (
                <div className="space-y-3 pt-2 border-t border-slate-400/15">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Niveau Prime du compte
                      </label>
                      <select
                        value={estPrimeLevel}
                        onChange={(e) => setEstPrimeLevel(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl bg-[#12192B] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                      >
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                          <option key={p} value={p}>
                            Prime {p}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Armes Évos (total)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={evoGunsCount}
                        onChange={(e) => setEvoGunsCount(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-xl bg-[#12192B] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Dont Évos niveau Max
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={evoGunsCount}
                        value={estEvoGunsMax}
                        onChange={(e) => setEstEvoGunsMax(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-xl bg-[#12192B] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Skins légendaires
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        value={estLegendarySkins}
                        onChange={(e) => setEstLegendarySkins(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-xl bg-[#12192B] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Skins simples
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={2000}
                        value={estSimpleSkins}
                        onChange={(e) => setEstSimpleSkins(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-xl bg-[#12192B] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Passes d’élite / Booyah
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={estElitePasses}
                        onChange={(e) => setEstElitePasses(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-xl bg-[#12192B] border border-slate-400/20 text-xs font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                    <div className="flex-1">
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Autres atouts (Katana, Emotes, Criminel, Hip Hop...)
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={estExtras}
                        onChange={(e) => setEstExtras(e.target.value)}
                        placeholder="Ex: AK Draco Max, MP40 Cobra, Emote Trône..."
                        className="w-full px-3 py-2 rounded-xl bg-[#12192B] border border-slate-400/20 text-xs text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={estimating}
                      onClick={handleRunAiEstimate}
                      className="kg-btn-blue inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{estimating ? 'Estimation IA...' : 'Estimer le prix (IA)'}</span>
                    </button>
                  </div>

                  {estimateError && (
                    <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                      {estimateError}
                    </div>
                  )}

                  {estimateResult && (
                    <div className="p-3.5 rounded-xl bg-[#12192B] border border-[#FF8A00]/45 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold text-[#38BDF8]">
                            {estimateResult.tierLabel}
                          </p>
                          <p className="font-mono-num text-xl font-bold text-[#FF9500]">
                            {formatMoney(estimateResult.estimatedPriceCfa, settings.currencySymbol)}
                          </p>
                          <p className="font-mono-num text-[11px] text-slate-400">
                            Fourchette : {formatMoney(estimateResult.minPriceCfa, settings.currencySymbol)} –{' '}
                            {formatMoney(estimateResult.maxPriceCfa, settings.currencySymbol)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleApplyEstimate}
                          className="kg-btn-primary px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Appliquer ce prix
                        </button>
                      </div>
                      {estimateResult.reasoning && (
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {estimateResult.reasoning}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <form onSubmit={handleSubmitUserListing} className="space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Titre de l’annonce</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Compte Héroïque Niv. 68 · 4 Armes Évo"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Rang</label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={rank}
                    onChange={(e) => setRank(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Niveau</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={level}
                    onChange={(e) => setLevel(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Tenues</label>
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    value={bundlesCount}
                    onChange={(e) => setBundlesCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Armes Évo</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={evoGunsCount}
                    onChange={(e) => setEvoGunsCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Prix demandé ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  required
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Description détaillée</label>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Précisez les passes d'élite, skins rares, liaisons sécurisées..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs text-slate-300">
                  Photos du compte ({photoUrls.length}/6)
                </label>

                <div className="flex flex-wrap gap-2">
                  <label className="kg-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-xs cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>{uploading ? 'Envoi...' : 'Importer des photos'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploading || photoUrls.length >= 6}
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>

                  <div className="flex-1 flex gap-2 min-w-[200px]">
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="Ou coller une URL image..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                    />
                    <button
                      type="button"
                      onClick={handleAddPhotoUrl}
                      className="kg-btn-tactile px-3 py-2 rounded-xl bg-white/10 text-xs text-[#F4F6FA] hover:bg-white/20 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {photoUrls.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                    {photoUrls.map((url, idx) => (
                      <div key={url + idx} className="relative aspect-square rounded-xl overflow-hidden border border-slate-400/20">
                        <img src={url} alt={`Aperçu ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setPhotoUrls((prev) => prev.filter((_, i) => i !== idx))}
                          className="kg-btn-tactile absolute top-1 right-1 p-0.5 rounded bg-black/75 text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-400/15">
                <button
                  type="button"
                  onClick={() => setShowSellModal(false)}
                  className="kg-btn-tactile px-4 py-2 rounded-xl text-sm text-slate-400 hover:text-white cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploading}
                  className="kg-btn-primary px-5 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Enregistrement...' : editingAccountId ? 'Enregistrer' : 'Publier le compte'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
