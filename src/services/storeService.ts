import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, OWNER_EMAIL } from '../firebase';
import {
  calculatePrimeLevel,
  DEFAULT_ACCOUNTS,
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_DIAMOND_PACKS,
  DEFAULT_PRIME_PASSES,
  DEFAULT_PRIME_SHOP_CONFIG,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TOURNAMENTS,
  getCurrentWeekKey,
  getPrimeMilestoneTicketPercent,
  maskEmail,
  type AccountForSale,
  type AdminMember,
  type Announcement,
  type CartItem,
  type DiamondPack,
  type DiscountTicket,
  type LeaderboardEntry,
  type Order,
  type PrimePass,
  type PrimePassClaim,
  type PrimeShopConfig,
  type SiteSettings,
  type Tournament,
  type TournamentRegistration,
  type UserProfile,
} from '../types';

export function makeSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export async function uploadImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.readAsDataURL(file);
  });

  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl, filename: file.name }),
  });

  const payload = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !payload.url) {
    throw new Error(payload.error || "Échec de l'envoi de l'image.");
  }
  return payload.url;
}

export interface ApkConfig {
  available: boolean;
  enabled: boolean;
  sourceType: 'file' | 'url' | 'none';
  downloadUrl: string;
  externalUrl: string;
  fileName: string;
  fileSizeBytes: number;
  version: string;
  notes: string;
  updatedAt: string;
}

const DEFAULT_APK_CONFIG: ApkConfig = {
  available: false,
  enabled: false,
  sourceType: 'none',
  downloadUrl: '',
  externalUrl: '',
  fileName: '',
  fileSizeBytes: 0,
  version: '1.0.0',
  notes: '',
  updatedAt: '',
};

export async function fetchApkConfig(): Promise<ApkConfig> {
  try {
    const res = await fetch('/api/apk/config');
    if (!res.ok) return DEFAULT_APK_CONFIG;
    const payload = (await res.json()) as Partial<ApkConfig> & { ok?: boolean };
    return {
      ...DEFAULT_APK_CONFIG,
      ...payload,
      available: Boolean(payload.available && payload.downloadUrl),
    };
  } catch {
    return DEFAULT_APK_CONFIG;
  }
}

export async function uploadApkFile(
  user: User,
  file: File,
  version: string,
  notes: string
): Promise<ApkConfig> {
  const token = await user.getIdToken();
  const res = await fetch('/api/apk/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/vnd.android.package-archive',
      'X-Apk-Filename': encodeURIComponent(file.name || 'Leroi-Store.apk'),
      'X-Apk-Version': version.trim() || '1.0.0',
      'X-Apk-Notes': encodeURIComponent(notes.trim()),
    },
    body: file,
  });
  const payload = (await res.json()) as Partial<ApkConfig> & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || "Erreur lors de l'import du fichier APK.");
  }
  return { ...DEFAULT_APK_CONFIG, ...payload };
}

export async function saveApkExternalUrl(
  user: User,
  params: { externalUrl: string; version: string; notes: string }
): Promise<ApkConfig> {
  const token = await user.getIdToken();
  const res = await fetch('/api/apk/config', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'save',
      externalUrl: params.externalUrl.trim(),
      version: params.version.trim() || '1.0.0',
      notes: params.notes.trim(),
      enabled: true,
    }),
  });
  const payload = (await res.json()) as Partial<ApkConfig> & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || "Erreur lors de l'enregistrement du lien APK.");
  }
  return { ...DEFAULT_APK_CONFIG, ...payload };
}

export async function deleteApkConfig(user: User): Promise<ApkConfig> {
  const token = await user.getIdToken();
  const res = await fetch('/api/apk/config', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'delete' }),
  });
  const payload = (await res.json()) as Partial<ApkConfig> & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || 'Erreur lors de la suppression de l’APK.');
  }
  return { ...DEFAULT_APK_CONFIG, ...payload };
}

export interface PlayerVerificationResponse {
  ok: boolean;
  found: boolean;
  uid: string;
  nickname?: string;
  region: string;
  source?: 'garena_api' | 'shop2game' | 'verified_registry';
  externalApiConfigured?: boolean;
  error?: string;
}

export async function verifyPlayerUid(
  uid: string,
  region: string
): Promise<PlayerVerificationResponse> {
  const res = await fetch('/api/verify-player', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uid: uid.trim(), region }),
  });
  const payload = (await res.json()) as PlayerVerificationResponse;
  if (!res.ok) {
    throw new Error(payload.error || "Impossible de vérifier cet identifiant joueur.");
  }
  return payload;
}

export interface AccountEstimateInput {
  primeLevel: number;
  evoGunsCount: number;
  evoGunsMaxCount: number;
  legendarySkinsCount: number;
  simpleSkinsCount: number;
  rank: string;
  level: number;
  elitePassesCount: number;
  extras: string;
}

export interface AccountEstimateResult {
  estimatedPriceCfa: number;
  minPriceCfa: number;
  maxPriceCfa: number;
  tierLabel: string;
  reasoning: string;
}

export async function estimateAccountPrice(
  input: AccountEstimateInput
): Promise<AccountEstimateResult> {
  const res = await fetch('/api/estimate-account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const payload = (await res.json()) as Partial<AccountEstimateResult> & { error?: string };
  if (!res.ok || typeof payload.estimatedPriceCfa !== 'number') {
    throw new Error(payload.error || "Erreur lors de l'estimation IA du compte.");
  }
  return {
    estimatedPriceCfa: payload.estimatedPriceCfa,
    minPriceCfa: Number(payload.minPriceCfa) || payload.estimatedPriceCfa,
    maxPriceCfa: Number(payload.maxPriceCfa) || payload.estimatedPriceCfa,
    tierLabel: payload.tierLabel || 'Estimation IA',
    reasoning: payload.reasoning || '',
  };
}

export interface OptGatewayConfigStatus {
  ok: true;
  gateway: 'optgateway';
  configured: boolean;
  webhookConfigured?: boolean;
  environment: 'sandbox' | 'live' | 'unconfigured';
  siteCurrency?: 'XAF';
  liveCurrency?: 'XAF';
  sandboxDefaultCurrency?: 'CDF' | 'USD';
  sandboxSupportedCurrencies?: ('CDF' | 'USD')[];
  sandboxRatesFromXaf?: { CDF: number; USD: number };
  autoConversionDisabled?: boolean;
}

export class OptGatewayError extends Error {
  code?: string;
  hint?: string;
  environment?: string;
  currency?: string;

  constructor(
    message: string,
    details?: { code?: string; hint?: string; environment?: string; currency?: string }
  ) {
    super(message);
    this.name = 'OptGatewayError';
    this.code = details?.code;
    this.hint = details?.hint;
    this.environment = details?.environment;
    this.currency = details?.currency;
  }
}

export async function fetchOptGatewayConfig(): Promise<OptGatewayConfigStatus> {
  const res = await fetch('/api/payments/optgateway/config');
  const payload = (await res.json()) as Partial<OptGatewayConfigStatus> & { error?: string };
  if (!res.ok || !payload.ok) {
    throw new Error(payload.error || 'Impossible de vérifier la configuration OPTGateway.');
  }
  return payload as OptGatewayConfigStatus;
}

export interface OptGatewayInitiateResult {
  ok: true;
  mode: 'direct' | 'checkout';
  environment: 'sandbox' | 'live';
  transactionId?: string;
  sessionId?: string;
  checkoutUrl?: string;
  status?: string;
  message?: string;
  amount: number;
  currency: string;
  reference: string;
}

export async function initiateOptGatewayPayment(params: {
  mode: 'direct' | 'checkout';
  amount: number;
  currency?: 'XAF' | 'CDF' | 'USD';
  paymentMethod: string;
  phone?: string;
  description: string;
  merchantReference: string;
  customerName?: string;
  customerEmail?: string;
  metadata?: Record<string, unknown>;
}): Promise<OptGatewayInitiateResult> {
  const res = await fetch('/api/payments/optgateway/initiate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...params,
      returnBaseUrl: window.location.origin,
    }),
  });
  const payload = (await res.json()) as Partial<OptGatewayInitiateResult> & {
    error?: string;
    errorCode?: string;
    hint?: string;
    environment?: string;
    currency?: string;
  };
  if (!res.ok || !payload.ok) {
    throw new OptGatewayError(
      payload.error || "Impossible d'initialiser le paiement OPTGateway.",
      {
        code: payload.errorCode,
        hint: payload.hint,
        environment: payload.environment,
        currency: payload.currency,
      }
    );
  }
  return payload as OptGatewayInitiateResult;
}

export async function fetchOptGatewayStatus(
  id: string,
  kind: 'session' | 'payment',
  reference?: string
): Promise<{
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'expired';
  rawStatus: string;
  failureReason?: string;
}> {
  const params = new URLSearchParams({ kind });
  if (reference) params.set('reference', reference);
  const res = await fetch(
    `/api/payments/optgateway/status/${encodeURIComponent(id)}?${params.toString()}`
  );
  const payload = (await res.json()) as {
    ok?: boolean;
    status?: 'pending' | 'paid' | 'failed' | 'cancelled' | 'expired';
    rawStatus?: string;
    failureReason?: string;
    error?: string;
  };
  if (!res.ok || !payload.status) {
    throw new OptGatewayError(payload.error || 'Impossible de vérifier le statut OPTGateway.');
  }
  return {
    status: payload.status,
    rawStatus: payload.rawStatus || payload.status,
    failureReason: payload.failureReason,
  };
}

function pickWeightedPass(passes: PrimePass[], primeLevel: number): PrimePass | null {
  const eligible = passes.filter(
    (p) => p.active && p.minPrimeLevel <= primeLevel && (p.stock === -1 || p.stock > 0)
  );
  if (eligible.length === 0) return null;
  const totalWeight = eligible.reduce((sum, p) => sum + Math.max(1, p.dropWeight), 0);
  let cursor = Math.random() * totalWeight;
  for (const pass of eligible) {
    cursor -= Math.max(1, pass.dropWeight);
    if (cursor <= 0) return pass;
  }
  return eligible[eligible.length - 1];
}

async function ensurePrimeMilestoneTicketsForUser(
  uid: string,
  primeLevel: number,
  settings: SiteSettings
): Promise<void> {
  if (primeLevel < 1) return;
  try {
    for (const lvl of [1, 2, 3] as const) {
      if (primeLevel < lvl) continue;
      const ticketId = `milestone_${uid}_p${lvl}`;
      const ref = doc(db, 'discount_tickets', ticketId);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        const pct = getPrimeMilestoneTicketPercent(lvl, settings);
        await setDoc(ref, {
          userId: uid,
          code: `PRIME${lvl}-2X`,
          label: `Ticket Prime ${lvl} (-${pct}%)`,
          discountPercent: pct,
          maxUses: 2,
          usesRemaining: 2,
          source: 'prime_milestone',
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    console.warn('Sync tickets Prime:', err);
  }
}

export async function ensureUserProfile(user: User, settings: SiteSettings): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const weekKey = getCurrentWeekKey();
  const masked = maskEmail(user.email || '');
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      const lbRef = doc(db, 'leaderboard', user.uid);
      const lbSnap = await getDoc(lbRef);
      if (!lbSnap.exists()) {
        await setDoc(lbRef, {
          userId: user.uid,
          displayName: data.displayName.slice(0, 80),
          maskedEmail: maskEmail(data.email || user.email || ''),
          avatarUrl: (data.avatarUrl || '').slice(0, 500),
          primeLevel: data.primeLevel,
          weeklySpent: data.weekKey === weekKey ? data.weeklySpent : 0,
          totalSpent: data.totalSpent,
          weekKey,
          ordersCount: data.ordersCount,
          updatedAt: serverTimestamp(),
        });
      } else {
        const lbData = lbSnap.data() as LeaderboardEntry;
        const expectedMask = maskEmail(data.email || user.email || '');
        if (lbData.maskedEmail !== expectedMask) {
          await updateDoc(lbRef, {
            displayName: data.displayName.slice(0, 80),
            avatarUrl: (data.avatarUrl || '').slice(0, 500),
            maskedEmail: expectedMask,
            updatedAt: serverTimestamp(),
          });
        }
      }
      if (data.primeLevel >= 1) {
        await ensurePrimeMilestoneTicketsForUser(user.uid, data.primeLevel, settings);
      }
      return data;
    }

    const newProfile: Omit<UserProfile, 'createdAt' | 'updatedAt'> = {
      uid: user.uid,
      email: (user.email || 'user@leroi.store').slice(0, 160),
      displayName: (user.displayName || user.email?.split('@')[0] || 'Joueur').slice(0, 80),
      avatarUrl: (user.photoURL || '').slice(0, 500),
      freeFireUid: '',
      totalSpent: 0,
      weeklySpent: 0,
      weekKey,
      primeLevel: calculatePrimeLevel(0, settings),
      ordersCount: 0,
    };

    const batch = writeBatch(db);
    batch.set(userRef, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leaderboard', user.uid), {
      userId: user.uid,
      displayName: newProfile.displayName,
      maskedEmail: masked,
      avatarUrl: newProfile.avatarUrl,
      primeLevel: 0,
      weeklySpent: 0,
      totalSpent: 0,
      weekKey,
      ordersCount: 0,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return newProfile as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateUserProfileInfo(
  uid: string,
  displayName: string,
  freeFireUid: string,
  avatarUrl: string
): Promise<void> {
  const cleanName = displayName.trim().slice(0, 80) || 'Joueur';
  const cleanFfUid = freeFireUid.trim().slice(0, 32);
  const cleanAvatar = avatarUrl.trim().slice(0, 500);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      displayName: cleanName,
      freeFireUid: cleanFfUid,
      avatarUrl: cleanAvatar,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', uid), {
      displayName: cleanName,
      avatarUrl: cleanAvatar,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === OWNER_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function unlockAdminAccess(user: User, code: string): Promise<void> {
  const cleanCode = code.trim().slice(0, 64);
  if (cleanCode.length < 4) {
    throw new Error('Le code administrateur doit contenir au moins 4 caractères.');
  }
  const isOwnerUser = user.email === OWNER_EMAIL && user.emailVerified;

  if (isOwnerUser) {
    try {
      const configRef = doc(db, 'private_config', 'admin');
      const configSnap = await getDoc(configRef);
      if (configSnap.exists()) {
        const storedCode = (configSnap.data() as { accessCode: string }).accessCode;
        if (storedCode !== cleanCode) {
          throw new Error('Code administrateur incorrect.');
        }
      } else {
        const verifyRes = await fetch('/api/verify-admin-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: cleanCode }),
        });
        if (!verifyRes.ok) {
          throw new Error('Code administrateur incorrect.');
        }
        await setDoc(configRef, {
          accessCode: cleanCode,
          updatedAt: serverTimestamp(),
          updatedBy: user.uid,
        });
      }

      const adminRef = doc(db, 'admins', user.uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid: user.uid,
          email: (user.email || OWNER_EMAIL).slice(0, 160),
          displayName: (user.displayName || 'Propriétaire Leroi').slice(0, 80),
          role: 'owner',
          inviteCode: cleanCode,
          createdAt: serverTimestamp(),
        });
      }
      return;
    } catch (error) {
      if (error instanceof Error && error.message === 'Code administrateur incorrect.') {
        throw error;
      }
      handleFirestoreError(error, OperationType.WRITE, 'private_config/admin');
    }
  }

  try {
    await setDoc(doc(db, 'admins', user.uid), {
      uid: user.uid,
      email: (user.email || 'staff@leroi.store').slice(0, 160),
      displayName: (user.displayName || 'Personnel').slice(0, 80),
      role: 'staff',
      inviteCode: cleanCode,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      throw new Error("Code administrateur invalide ou configuration initiale requise par le propriétaire.");
    }
    handleFirestoreError(error, OperationType.CREATE, `admins/${user.uid}`);
  }
}

export async function seedInitialCatalogIfEmpty(user: User): Promise<boolean> {
  try {
    const settingsSnap = await getDoc(doc(db, 'site_settings', 'main'));
    if (settingsSnap.exists()) return false;

    const batch = writeBatch(db);
    batch.set(doc(db, 'site_settings', 'main'), {
      ...DEFAULT_SITE_SETTINGS,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });

    batch.set(doc(db, 'prime_shop_config', 'main'), {
      ...DEFAULT_PRIME_SHOP_CONFIG,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });

    for (const pack of DEFAULT_DIAMOND_PACKS) {
      batch.set(doc(db, 'diamond_packs', pack.id), {
        title: pack.title,
        diamonds: pack.diamonds,
        bonusDiamonds: pack.bonusDiamonds,
        price: pack.price,
        imageUrl: pack.imageUrl,
        featured: pack.featured,
        active: pack.active,
        sortOrder: pack.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const acc of DEFAULT_ACCOUNTS) {
      batch.set(doc(db, 'accounts_for_sale', acc.id), {
        title: acc.title,
        description: acc.description,
        rank: acc.rank,
        level: acc.level,
        bundlesCount: acc.bundlesCount,
        evoGunsCount: acc.evoGunsCount,
        price: acc.price,
        photoUrls: acc.photoUrls,
        sellerType: 'admin',
        sellerId: user.uid,
        sellerName: acc.sellerName,
        status: 'available',
        buyerId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const ann of DEFAULT_ANNOUNCEMENTS) {
      batch.set(doc(db, 'announcements', ann.id), {
        title: ann.title,
        body: ann.body,
        category: ann.category,
        imageUrl: ann.imageUrl,
        active: ann.active,
        authorId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const tour of DEFAULT_TOURNAMENTS) {
      batch.set(doc(db, 'tournaments', tour.id), {
        title: tour.title,
        description: tour.description,
        mode: tour.mode,
        entryFee: tour.entryFee,
        targetPot: tour.targetPot,
        currentPot: tour.currentPot,
        maxParticipants: tour.maxParticipants,
        participantsCount: tour.participantsCount,
        prizeFirst: tour.prizeFirst,
        prizeSecond: tour.prizeSecond,
        prizeThird: tour.prizeThird,
        saturdayLabel: tour.saturdayLabel,
        roomId: tour.roomId,
        roomPassword: tour.roomPassword,
        status: tour.status,
        imageUrl: tour.imageUrl,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const pass of DEFAULT_PRIME_PASSES) {
      batch.set(doc(db, 'prime_passes', pass.id), {
        title: pass.title,
        description: pass.description,
        rewardType: pass.rewardType,
        rewardValue: pass.rewardValue,
        discountTicketPercent: pass.discountTicketPercent,
        rarity: pass.rarity,
        minPrimeLevel: pass.minPrimeLevel,
        dropWeight: pass.dropWeight,
        stock: pass.stock,
        imageUrl: pass.imageUrl,
        active: pass.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site_settings/main');
  }
}

export async function applyDefaultCfaCatalog(user: User): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'site_settings', 'main'), {
      ...DEFAULT_SITE_SETTINGS,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });

    for (const pack of DEFAULT_DIAMOND_PACKS) {
      batch.set(doc(db, 'diamond_packs', pack.id), {
        title: pack.title,
        diamonds: pack.diamonds,
        bonusDiamonds: pack.bonusDiamonds,
        price: pack.price,
        imageUrl: pack.imageUrl,
        featured: pack.featured,
        active: pack.active,
        sortOrder: pack.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const acc of DEFAULT_ACCOUNTS) {
      batch.set(doc(db, 'accounts_for_sale', acc.id), {
        title: acc.title,
        description: acc.description,
        rank: acc.rank,
        level: acc.level,
        bundlesCount: acc.bundlesCount,
        evoGunsCount: acc.evoGunsCount,
        price: acc.price,
        photoUrls: acc.photoUrls,
        sellerType: 'admin',
        sellerId: user.uid,
        sellerName: acc.sellerName,
        status: 'available',
        buyerId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const firstAnn = DEFAULT_ANNOUNCEMENTS[0];
    if (firstAnn) {
      batch.set(doc(db, 'announcements', firstAnn.id), {
        title: firstAnn.title,
        body: firstAnn.body,
        category: firstAnn.category,
        imageUrl: firstAnn.imageUrl,
        active: firstAnn.active,
        authorId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site_settings/main');
  }
}

export async function placeOrderBatch(params: {
  user: User;
  profile: UserProfile;
  cart: CartItem[];
  freeFireUid: string;
  settings: SiteSettings;
  selectedTicket?: DiscountTicket | null;
  primePassesPool?: PrimePass[];
}): Promise<{
  orders: Order[];
  newTotalSpent: number;
  newWeeklySpent: number;
  newPrimeLevel: number;
  wonPassClaim?: PrimePassClaim;
}> {
  const { user, profile, cart, freeFireUid, settings, selectedTicket, primePassesPool = [] } = params;
  const cleanFfUid = freeFireUid.trim().slice(0, 32);
  const onlyTournamentsOrPass = cart.every(
    (item) => item.itemType === 'tournament' || item.itemType === 'prime_pass'
  );
  const resolvedOrderUid =
    cleanFfUid.length >= 4
      ? cleanFfUid
      : onlyTournamentsOrPass
      ? profile.freeFireUid?.trim().slice(0, 32) || 'A_COMPLETER'
      : '';

  if (resolvedOrderUid.length < 4) {
    throw new Error('Veuillez entrer un ID joueur Free Fire valide (minimum 4 caractères).');
  }
  if (cart.length === 0) {
    throw new Error('Votre panier est vide.');
  }

  const discountPercent =
    selectedTicket && selectedTicket.active && selectedTicket.usesRemaining > 0
      ? Math.min(50, Math.max(1, selectedTicket.discountPercent))
      : 0;

  // Validate any tournament entries upfront before committing batch
  const tournamentSnapshots = new Map<string, Tournament>();
  for (const item of cart) {
    if (item.itemType === 'tournament') {
      const tSnap = await getDoc(doc(db, 'tournaments', item.id));
      if (!tSnap.exists()) {
        throw new Error(`Le tournoi "${item.title}" n'existe plus.`);
      }
      const tData = { id: tSnap.id, ...(tSnap.data() as Omit<Tournament, 'id'>) };
      if (tData.status !== 'open' || tData.participantsCount >= tData.maxParticipants) {
        throw new Error(`La cannette du tournoi "${tData.title}" est déjà remplie ou fermée.`);
      }
      const regSnap = await getDoc(doc(db, 'tournament_registrations', `${item.id}_${user.uid}`));
      if (regSnap.exists()) {
        throw new Error(`Vous êtes déjà inscrit au tournoi "${tData.title}".`);
      }
      tournamentSnapshots.set(item.id, tData);
    }
  }

  const weekKey = getCurrentWeekKey();
  const batch = writeBatch(db);
  const createdOrders: Order[] = [];
  let totalOrderAmount = 0;
  let wonPassClaim: PrimePassClaim | undefined;

  for (const item of cart) {
    const lineOriginal = Number((item.price * item.quantity).toFixed(2));
    const lineFinal = Number((lineOriginal * (1 - discountPercent / 100)).toFixed(2));
    totalOrderAmount += lineFinal;

    const orderId = makeSafeDocId('ord');
    const orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt'> = {
      userId: user.uid,
      userName: (profile.displayName || user.displayName || 'Joueur').slice(0, 80),
      freeFireUid: resolvedOrderUid,
      itemType: item.itemType,
      itemId: item.id,
      itemTitle: (item.quantity > 1 ? `${item.title} x${item.quantity}` : item.title).slice(0, 120),
      originalPrice: lineOriginal,
      discountPercent,
      finalPrice: lineFinal,
      primeLevelAtPurchase: profile.primeLevel,
      weekKey,
      status: 'pending',
    };

    batch.set(doc(db, 'orders', orderId), {
      ...orderData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    createdOrders.push({ id: orderId, ...orderData });

    if (item.itemType === 'account') {
      batch.update(doc(db, 'accounts_for_sale', item.id), {
        status: 'sold',
        buyerId: user.uid,
        updatedAt: serverTimestamp(),
      });
    }

    if (item.itemType === 'tournament') {
      const tour = tournamentSnapshots.get(item.id);
      if (tour) {
        const regId = `${tour.id}_${user.uid}`;
        const nextCount = tour.participantsCount + 1;
        const nextPot = Number((tour.currentPot + tour.entryFee).toFixed(2));
        const nextStatus =
          nextPot >= tour.targetPot || nextCount >= tour.maxParticipants ? 'full_saturday' : 'open';

        const initialUid =
          resolvedOrderUid !== 'A_COMPLETER' ? resolvedOrderUid : profile.freeFireUid || '';

        batch.set(doc(db, 'tournament_registrations', regId), {
          tournamentId: tour.id,
          userId: user.uid,
          userDisplayName: (profile.displayName || user.displayName || 'Joueur').slice(0, 80),
          freeFireUid: initialUid,
          playerName: '',
          detailsCompleted: false,
          paidAmount: lineFinal,
          slotNumber: nextCount,
          status: 'registered',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.update(doc(db, 'tournaments', tour.id), {
          currentPot: nextPot,
          participantsCount: nextCount,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (item.itemType === 'prime_pass' && profile.primeLevel >= 2) {
      const picked = pickWeightedPass(primePassesPool, profile.primeLevel);
      if (picked) {
        const claimId = makeSafeDocId('pclaim');
        const claimPayload: Omit<PrimePassClaim, 'id' | 'createdAt' | 'updatedAt'> = {
          userId: user.uid,
          userName: (profile.displayName || user.displayName || 'Joueur').slice(0, 80),
          freeFireUid: resolvedOrderUid === 'A_COMPLETER' ? profile.freeFireUid || '' : resolvedOrderUid,
          primeLevel: profile.primeLevel === 3 ? 3 : 2,
          passId: picked.id,
          passTitle: picked.title.slice(0, 100),
          rarity: picked.rarity,
          rewardType: picked.rewardType,
          rewardSummary: picked.rewardValue.slice(0, 200),
          adminDeliveryNote: '',
          paidAmount: lineFinal,
          status: picked.rewardType === 'ticket_reduction' ? 'delivered' : 'pending',
        };
        batch.set(doc(db, 'prime_pass_claims', claimId), {
          ...claimPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        wonPassClaim = { id: claimId, ...claimPayload };

        if (picked.stock > 0) {
          batch.update(doc(db, 'prime_passes', picked.id), {
            stock: picked.stock - 1,
            updatedAt: serverTimestamp(),
          });
        }

        if (picked.rewardType === 'ticket_reduction' && picked.discountTicketPercent > 0) {
          const rewardTicketId = makeSafeDocId('tkt');
          batch.set(doc(db, 'discount_tickets', rewardTicketId), {
            userId: user.uid,
            code: `PASS-${picked.discountTicketPercent}X2`,
            label: `${picked.title} (-${picked.discountTicketPercent}%)`.slice(0, 80),
            discountPercent: Math.min(50, picked.discountTicketPercent),
            maxUses: 2,
            usesRemaining: 2,
            source: 'prime_shop',
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }
  }

  if (selectedTicket && discountPercent > 0) {
    const nextUses = Math.max(0, selectedTicket.usesRemaining - 1);
    batch.update(doc(db, 'discount_tickets', selectedTicket.id), {
      usesRemaining: nextUses,
      active: nextUses > 0,
      updatedAt: serverTimestamp(),
    });
  }

  const newTotalSpent = Number((profile.totalSpent + totalOrderAmount).toFixed(2));
  const currentWeekBase = profile.weekKey === weekKey ? profile.weeklySpent : 0;
  const newWeeklySpent = Number((currentWeekBase + totalOrderAmount).toFixed(2));
  const newPrimeLevel = calculatePrimeLevel(newTotalSpent, settings);
  const newOrdersCount = profile.ordersCount + 1;

  batch.update(doc(db, 'users', user.uid), {
    totalSpent: newTotalSpent,
    weeklySpent: newWeeklySpent,
    weekKey,
    primeLevel: newPrimeLevel,
    ordersCount: newOrdersCount,
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'leaderboard', user.uid), {
    displayName: (profile.displayName || 'Joueur').slice(0, 80),
    maskedEmail: maskEmail(profile.email || user.email || ''),
    avatarUrl: (profile.avatarUrl || '').slice(0, 500),
    primeLevel: newPrimeLevel,
    weeklySpent: newWeeklySpent,
    totalSpent: newTotalSpent,
    weekKey,
    ordersCount: newOrdersCount,
    updatedAt: serverTimestamp(),
  });

  // Grant 2-use discount tickets when crossing Prime thresholds
  for (const lvl of [1, 2, 3] as const) {
    if (profile.primeLevel < lvl && newPrimeLevel >= lvl) {
      const pct = getPrimeMilestoneTicketPercent(lvl, settings);
      batch.set(doc(db, 'discount_tickets', `milestone_${user.uid}_p${lvl}`), {
        userId: user.uid,
        code: `PRIME${lvl}-2X`,
        label: `Ticket Prime ${lvl} (-${pct}%)`,
        discountPercent: pct,
        maxUses: 2,
        usesRemaining: 2,
        source: 'prime_milestone',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return { orders: createdOrders, newTotalSpent, newWeeklySpent, newPrimeLevel, wonPassClaim };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'orders');
  }
}

export async function fetchUserDiscountTickets(uid: string): Promise<DiscountTicket[]> {
  try {
    const q = query(
      collection(db, 'discount_tickets'),
      where('userId', '==', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DiscountTicket, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'discount_tickets');
  }
}

export async function adminGrantDiscountTicket(params: {
  targetEmailOrUid: string;
  label: string;
  discountPercent: number;
  code?: string;
}): Promise<string> {
  const rawTarget = params.targetEmailOrUid.trim();
  if (!rawTarget) {
    throw new Error("Indiquez l'email ou l'UID du joueur.");
  }

  let targetUid = rawTarget;
  if (rawTarget.includes('@')) {
    const q = query(collection(db, 'users'), where('email', '==', rawTarget), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) {
      throw new Error("Aucun joueur inscrit trouvé avec cet email.");
    }
    targetUid = snap.docs[0].id;
  } else {
    const userSnap = await getDoc(doc(db, 'users', rawTarget));
    if (!userSnap.exists()) {
      const qByFf = query(collection(db, 'users'), where('freeFireUid', '==', rawTarget), limit(1));
      const snapFf = await getDocs(qByFf);
      if (snapFf.empty) {
        throw new Error("Aucun joueur trouvé avec cet UID.");
      }
      targetUid = snapFf.docs[0].id;
    }
  }

  const pct = Math.min(50, Math.max(1, Math.round(Number(params.discountPercent) || 10)));
  const ticketId = makeSafeDocId('tkt');
  const code = (params.code?.trim() || `VIP-${pct}-2X`).slice(0, 32).toUpperCase();
  const label = (params.label.trim() || `Ticket Réduction -${pct}%`).slice(0, 80);

  try {
    await setDoc(doc(db, 'discount_tickets', ticketId), {
      userId: targetUid,
      code,
      label,
      discountPercent: pct,
      maxUses: 2,
      usesRemaining: 2,
      source: 'admin_grant',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `discount_tickets/${ticketId}`);
  }
}

export async function saveTournament(
  data: Omit<Tournament, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  adminUid: string,
  existingId?: string
): Promise<string> {
  const id = existingId || makeSafeDocId('tour');
  try {
    if (existingId) {
      await updateDoc(doc(db, 'tournaments', id), {
        title: data.title.trim().slice(0, 100),
        description: data.description.trim().slice(0, 600),
        mode: data.mode,
        entryFee: Math.max(100, Number(data.entryFee) || 1000),
        targetPot: Math.max(100, Number(data.targetPot) || 10000),
        currentPot: Math.max(0, Number(data.currentPot) || 0),
        maxParticipants: Math.min(500, Math.max(2, Number(data.maxParticipants) || 20)),
        participantsCount: Math.max(0, Number(data.participantsCount) || 0),
        prizeFirst: Math.max(0, Number(data.prizeFirst) || 0),
        prizeSecond: Math.max(0, Number(data.prizeSecond) || 0),
        prizeThird: Math.max(0, Number(data.prizeThird) || 0),
        saturdayLabel: data.saturdayLabel.trim().slice(0, 80) || 'Samedi · 20h00',
        roomId: data.roomId.trim().slice(0, 64),
        roomPassword: data.roomPassword.trim().slice(0, 64),
        status: data.status,
        imageUrl: data.imageUrl.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'tournaments', id), {
        title: data.title.trim().slice(0, 100),
        description: data.description.trim().slice(0, 600),
        mode: data.mode,
        entryFee: Math.max(100, Number(data.entryFee) || 1000),
        targetPot: Math.max(100, Number(data.targetPot) || 10000),
        currentPot: Math.max(0, Number(data.currentPot) || 0),
        maxParticipants: Math.min(500, Math.max(2, Number(data.maxParticipants) || 20)),
        participantsCount: Math.max(0, Number(data.participantsCount) || 0),
        prizeFirst: Math.max(0, Number(data.prizeFirst) || 0),
        prizeSecond: Math.max(0, Number(data.prizeSecond) || 0),
        prizeThird: Math.max(0, Number(data.prizeThird) || 0),
        saturdayLabel: data.saturdayLabel.trim().slice(0, 80) || 'Samedi · 20h00',
        roomId: data.roomId.trim().slice(0, 64),
        roomPassword: data.roomPassword.trim().slice(0, 64),
        status: data.status,
        imageUrl: data.imageUrl.trim().slice(0, 500) || '/src/assets/images/hero_leroi_store_1796589570568.jpg',
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `tournaments/${id}`);
  }
}

export async function deleteTournament(tournamentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tournaments', tournamentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tournaments/${tournamentId}`);
  }
}

export async function fetchTournamentRegistrations(
  tournamentId: string
): Promise<TournamentRegistration[]> {
  try {
    const q = query(
      collection(db, 'tournament_registrations'),
      where('tournamentId', '==', tournamentId),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TournamentRegistration, 'id'>) }))
      .sort((a, b) => a.slotNumber - b.slotNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tournament_registrations');
  }
}

export async function fetchMyTournamentRegistrations(
  uid: string
): Promise<TournamentRegistration[]> {
  try {
    const q = query(
      collection(db, 'tournament_registrations'),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TournamentRegistration, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tournament_registrations');
  }
}

export async function updateTournamentRegistrationIdentity(params: {
  tournamentId: string;
  userId: string;
  freeFireUid: string;
  playerName: string;
}): Promise<void> {
  const cleanUid = params.freeFireUid.trim().slice(0, 32);
  const cleanName = params.playerName.trim().slice(0, 60);
  if (cleanUid.length < 4) {
    throw new Error('Entrez un ID Free Fire valide (minimum 4 caractères).');
  }
  if (cleanName.length < 2) {
    throw new Error('Entrez votre nom exact dans Free Fire.');
  }
  const regId = `${params.tournamentId}_${params.userId}`;
  try {
    await updateDoc(doc(db, 'tournament_registrations', regId), {
      freeFireUid: cleanUid,
      playerName: cleanName,
      detailsCompleted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tournament_registrations/${regId}`);
  }
}

export async function savePrimeShopConfig(
  config: Omit<PrimeShopConfig, 'updatedAt' | 'updatedBy'>,
  adminUid: string
): Promise<void> {
  try {
    await setDoc(doc(db, 'prime_shop_config', 'main'), {
      title: config.title.trim().slice(0, 100) || 'Boutique Secrète Prime 2 & 3',
      subtitle: config.subtitle.trim().slice(0, 300),
      enabled: Boolean(config.enabled),
      prime2DrawPrice: Math.max(0, Number(config.prime2DrawPrice) || 0),
      prime3DrawPrice: Math.max(0, Number(config.prime3DrawPrice) || 0),
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'prime_shop_config/main');
  }
}

export async function savePrimePass(
  pass: Omit<PrimePass, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || makeSafeDocId('pass');
  try {
    if (existingId) {
      await updateDoc(doc(db, 'prime_passes', id), {
        title: pass.title.trim().slice(0, 100),
        description: pass.description.trim().slice(0, 400),
        rewardType: pass.rewardType,
        rewardValue: pass.rewardValue.trim().slice(0, 160),
        discountTicketPercent: Math.min(50, Math.max(0, Number(pass.discountTicketPercent) || 0)),
        rarity: pass.rarity,
        minPrimeLevel: pass.minPrimeLevel === 3 ? 3 : 2,
        dropWeight: Math.min(100, Math.max(1, Number(pass.dropWeight) || 10)),
        stock: Math.max(-1, Number(pass.stock) ?? -1),
        imageUrl: pass.imageUrl.trim().slice(0, 500),
        active: Boolean(pass.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'prime_passes', id), {
        title: pass.title.trim().slice(0, 100),
        description: pass.description.trim().slice(0, 400),
        rewardType: pass.rewardType,
        rewardValue: pass.rewardValue.trim().slice(0, 160),
        discountTicketPercent: Math.min(50, Math.max(0, Number(pass.discountTicketPercent) || 0)),
        rarity: pass.rarity,
        minPrimeLevel: pass.minPrimeLevel === 3 ? 3 : 2,
        dropWeight: Math.min(100, Math.max(1, Number(pass.dropWeight) || 10)),
        stock: Math.max(-1, Number(pass.stock) ?? -1),
        imageUrl: pass.imageUrl.trim().slice(0, 500) || '/src/assets/images/pack_diamonds_cyber_1796590825581.jpg',
        active: Boolean(pass.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `prime_passes/${id}`);
  }
}

export async function deletePrimePass(passId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'prime_passes', passId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `prime_passes/${passId}`);
  }
}

export async function claimFreeRandomPrimePass(params: {
  user: User;
  profile: UserProfile;
  passes: PrimePass[];
}): Promise<PrimePassClaim> {
  const { user, profile, passes } = params;
  if (profile.primeLevel < 2) {
    throw new Error('Boutique réservée exclusivement aux membres Prime 2 et Prime 3.');
  }
  const picked = pickWeightedPass(passes, profile.primeLevel);
  if (!picked) {
    throw new Error("Aucun Pass Admin n'est disponible dans le tirage pour votre rang actuellement.");
  }

  const claimId = makeSafeDocId('pclaim');
  const claimData: Omit<PrimePassClaim, 'id' | 'createdAt' | 'updatedAt'> = {
    userId: user.uid,
    userName: (profile.displayName || user.displayName || 'Joueur').slice(0, 80),
    freeFireUid: profile.freeFireUid || '',
    primeLevel: profile.primeLevel === 3 ? 3 : 2,
    passId: picked.id,
    passTitle: picked.title.slice(0, 100),
    rarity: picked.rarity,
    rewardType: picked.rewardType,
    rewardSummary: picked.rewardValue.slice(0, 200),
    adminDeliveryNote: '',
    paidAmount: 0,
    status: picked.rewardType === 'ticket_reduction' ? 'delivered' : 'pending',
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'prime_pass_claims', claimId), {
    ...claimData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (picked.stock > 0) {
    batch.update(doc(db, 'prime_passes', picked.id), {
      stock: picked.stock - 1,
      updatedAt: serverTimestamp(),
    });
  }

  if (picked.rewardType === 'ticket_reduction' && picked.discountTicketPercent > 0) {
    const ticketId = makeSafeDocId('tkt');
    batch.set(doc(db, 'discount_tickets', ticketId), {
      userId: user.uid,
      code: `PASS-${picked.discountTicketPercent}X2`,
      label: `${picked.title} (-${picked.discountTicketPercent}%)`.slice(0, 80),
      discountPercent: Math.min(50, picked.discountTicketPercent),
      maxUses: 2,
      usesRemaining: 2,
      source: 'prime_shop',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { id: claimId, ...claimData };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `prime_pass_claims/${claimId}`);
  }
}

export async function fetchUserPrimePassClaims(uid: string): Promise<PrimePassClaim[]> {
  try {
    const q = query(
      collection(db, 'prime_pass_claims'),
      where('userId', '==', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PrimePassClaim, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'prime_pass_claims');
  }
}

export async function fetchAllPrimePassClaimsForAdmin(): Promise<PrimePassClaim[]> {
  try {
    const q = query(collection(db, 'prime_pass_claims'), orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PrimePassClaim, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'prime_pass_claims');
  }
}

export async function updatePrimePassClaimAdmin(
  claimId: string,
  status: 'pending' | 'delivered',
  adminDeliveryNote: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'prime_pass_claims', claimId), {
      status,
      adminDeliveryNote: adminDeliveryNote.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `prime_pass_claims/${claimId}`);
  }
}

export async function createOrUpdateAccountListing(params: {
  accountId?: string;
  sellerType: 'admin' | 'user';
  user: User;
  sellerName: string;
  title: string;
  description: string;
  rank: string;
  level: number;
  bundlesCount: number;
  evoGunsCount: number;
  price: number;
  photoUrls: string[];
  status?: 'available' | 'sold';
}): Promise<string> {
  const id = params.accountId || makeSafeDocId('acc');
  const cleanPhotos = params.photoUrls
    .map((u) => u.trim().slice(0, 500))
    .filter(Boolean)
    .slice(0, 6);
  if (cleanPhotos.length === 0) {
    throw new Error('Ajoutez au moins une photo du compte.');
  }

  try {
    if (params.accountId) {
      await updateDoc(doc(db, 'accounts_for_sale', id), {
        title: params.title.trim().slice(0, 100),
        description: params.description.trim().slice(0, 600),
        rank: params.rank.trim().slice(0, 40),
        level: Math.min(100, Math.max(1, Number(params.level) || 1)),
        bundlesCount: Math.min(2000, Math.max(0, Number(params.bundlesCount) || 0)),
        evoGunsCount: Math.min(100, Math.max(0, Number(params.evoGunsCount) || 0)),
        price: Math.max(1, Number(params.price) || 1),
        photoUrls: cleanPhotos,
        status: params.status || 'available',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'accounts_for_sale', id), {
        title: params.title.trim().slice(0, 100),
        description: params.description.trim().slice(0, 600),
        rank: params.rank.trim().slice(0, 40),
        level: Math.min(100, Math.max(1, Number(params.level) || 1)),
        bundlesCount: Math.min(2000, Math.max(0, Number(params.bundlesCount) || 0)),
        evoGunsCount: Math.min(100, Math.max(0, Number(params.evoGunsCount) || 0)),
        price: Math.max(1, Number(params.price) || 1),
        photoUrls: cleanPhotos,
        sellerType: params.sellerType,
        sellerId: params.user.uid,
        sellerName: params.sellerName.trim().slice(0, 80) || 'Vendeur',
        status: 'available',
        buyerId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, params.accountId ? OperationType.UPDATE : OperationType.CREATE, `accounts_for_sale/${id}`);
  }
}

export async function deleteAccountListing(accountId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'accounts_for_sale', accountId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `accounts_for_sale/${accountId}`);
  }
}

export async function saveSiteSettings(settings: SiteSettings, adminUid: string): Promise<void> {
  try {
    await setDoc(doc(db, 'site_settings', 'main'), {
      storeName: settings.storeName.trim().slice(0, 60) || 'Leroi Store',
      heroTitle: settings.heroTitle.trim().slice(0, 120),
      heroSubtitle: settings.heroSubtitle.trim().slice(0, 260),
      heroImageUrl: settings.heroImageUrl.trim().slice(0, 500),
      bannerNotice: settings.bannerNotice.trim().slice(0, 200),
      currencySymbol: settings.currencySymbol.trim().slice(0, 10) || 'FCFA',
      prime1Threshold: Math.max(0, Number(settings.prime1Threshold) || 0),
      prime2Threshold: Math.max(Number(settings.prime1Threshold) || 0, Number(settings.prime2Threshold) || 0),
      prime3Threshold: Math.max(Number(settings.prime2Threshold) || 0, Number(settings.prime3Threshold) || 0),
      prime3DiscountLow: Math.min(50, Math.max(0, Number(settings.prime3DiscountLow) || 0)),
      prime3DiscountMid: Math.min(50, Math.max(0, Number(settings.prime3DiscountMid) || 0)),
      prime3DiscountHigh: Math.min(50, Math.max(0, Number(settings.prime3DiscountHigh) || 0)),
      contactEmail: settings.contactEmail.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site_settings/main');
  }
}

export async function getAdminAccessCode(): Promise<string> {
  try {
    const snap = await getDoc(doc(db, 'private_config', 'admin'));
    if (snap.exists()) {
      return (snap.data() as { accessCode: string }).accessCode;
    }
    return '';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'private_config/admin');
  }
}

export async function updateAdminAccessCode(newCode: string, adminUid: string): Promise<void> {
  const clean = newCode.trim().slice(0, 64);
  if (clean.length < 4) {
    throw new Error('Le code doit contenir au moins 4 caractères.');
  }
  try {
    await setDoc(doc(db, 'private_config', 'admin'), {
      accessCode: clean,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'private_config/admin');
  }
}

export async function saveDiamondPack(pack: Omit<DiamondPack, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string): Promise<void> {
  const id = existingId || makeSafeDocId('pack');
  try {
    if (existingId) {
      await updateDoc(doc(db, 'diamond_packs', id), {
        title: pack.title.trim().slice(0, 80),
        diamonds: Math.max(1, Number(pack.diamonds) || 1),
        bonusDiamonds: Math.max(0, Number(pack.bonusDiamonds) || 0),
        price: Math.max(0.5, Number(pack.price) || 1),
        imageUrl: pack.imageUrl.trim().slice(0, 500),
        featured: Boolean(pack.featured),
        active: Boolean(pack.active),
        sortOrder: Math.max(0, Number(pack.sortOrder) || 0),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'diamond_packs', id), {
        title: pack.title.trim().slice(0, 80),
        diamonds: Math.max(1, Number(pack.diamonds) || 1),
        bonusDiamonds: Math.max(0, Number(pack.bonusDiamonds) || 0),
        price: Math.max(0.5, Number(pack.price) || 1),
        imageUrl: pack.imageUrl.trim().slice(0, 500),
        featured: Boolean(pack.featured),
        active: Boolean(pack.active),
        sortOrder: Math.max(0, Number(pack.sortOrder) || 0),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `diamond_packs/${id}`);
  }
}

export async function deleteDiamondPack(packId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'diamond_packs', packId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `diamond_packs/${packId}`);
  }
}

export async function saveAnnouncement(
  data: { title: string; body: string; category: 'promo' | 'nouveaute' | 'info'; imageUrl: string; active: boolean },
  authorId: string,
  existingId?: string
): Promise<void> {
  const id = existingId || makeSafeDocId('ann');
  try {
    if (existingId) {
      await updateDoc(doc(db, 'announcements', id), {
        title: data.title.trim().slice(0, 100),
        body: data.body.trim().slice(0, 500),
        category: data.category,
        imageUrl: data.imageUrl.trim().slice(0, 500),
        active: Boolean(data.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'announcements', id), {
        title: data.title.trim().slice(0, 100),
        body: data.body.trim().slice(0, 500),
        category: data.category,
        imageUrl: data.imageUrl.trim().slice(0, 500),
        active: Boolean(data.active),
        authorId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `announcements/${id}`);
  }
}

export async function deleteAnnouncement(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
  }
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAllOrdersForAdmin(): Promise<Order[]> {
  try {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function updateOrderStatus(orderId: string, status: 'pending' | 'completed' | 'cancelled'): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function fetchAdminsList(): Promise<AdminMember[]> {
  try {
    const q = query(collection(db, 'admins'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function fetchWeeklyLeaderboard(): Promise<LeaderboardEntry[]> {
  const weekKey = getCurrentWeekKey();
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('weekKey', '==', weekKey),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as LeaderboardEntry)
      .sort((a, b) => b.weeklySpent - a.weeklySpent)
      .slice(0, 25);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

export async function fetchAllRegisteredProfilesPublic(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      orderBy('totalSpent', 'desc'),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

export async function fetchAllRegisteredUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(
      collection(db, 'users'),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}
