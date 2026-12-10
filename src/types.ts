import type { Timestamp } from 'firebase/firestore';

export type PrimeLevel = 0 | 1 | 2 | 3;

export interface SiteSettings {
  storeName: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  bannerNotice: string;
  currencySymbol: string;
  prime1Threshold: number;
  prime2Threshold: number;
  prime3Threshold: number;
  prime3DiscountLow: number;
  prime3DiscountMid: number;
  prime3DiscountHigh: number;
  contactEmail: string;
  updatedAt?: Timestamp;
  updatedBy?: string;
}

export interface DiamondPack {
  id: string;
  title: string;
  diamonds: number;
  bonusDiamonds: number;
  price: number;
  imageUrl: string;
  featured: boolean;
  active: boolean;
  sortOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AccountForSale {
  id: string;
  title: string;
  description: string;
  rank: string;
  level: number;
  bundlesCount: number;
  evoGunsCount: number;
  price: number;
  photoUrls: string[];
  sellerType: 'admin' | 'user';
  sellerId: string;
  sellerName: string;
  status: 'available' | 'sold';
  buyerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: 'promo' | 'nouveaute' | 'info';
  imageUrl: string;
  active: boolean;
  authorId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  freeFireUid: string;
  totalSpent: number;
  weeklySpent: number;
  weekKey: string;
  primeLevel: PrimeLevel;
  ordersCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  maskedEmail?: string;
  avatarUrl: string;
  primeLevel: PrimeLevel;
  weeklySpent: number;
  totalSpent: number;
  weekKey: string;
  ordersCount: number;
  updatedAt?: Timestamp;
}

export type OrderItemType = 'diamonds' | 'account' | 'tournament' | 'prime_pass';

export interface Order {
  id: string;
  userId: string;
  userName: string;
  freeFireUid: string;
  itemType: OrderItemType;
  itemId: string;
  itemTitle: string;
  originalPrice: number;
  discountPercent: number;
  finalPrice: number;
  primeLevelAtPurchase: PrimeLevel;
  weekKey: string;
  status: 'pending' | 'completed' | 'cancelled';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminMember {
  uid: string;
  email: string;
  displayName: string;
  role: 'owner' | 'staff';
  inviteCode: string;
  createdAt?: Timestamp;
}

export interface CartItem {
  id: string;
  itemType: OrderItemType;
  title: string;
  subtitle: string;
  price: number;
  imageUrl: string;
  quantity: number;
}

export type TournamentMode = 'Solo' | 'Duo' | 'Squad';
export type TournamentStatus = 'open' | 'full_saturday' | 'completed' | 'cancelled';

export interface Tournament {
  id: string;
  title: string;
  description: string;
  mode: TournamentMode;
  entryFee: number;
  targetPot: number;
  currentPot: number;
  maxParticipants: number;
  participantsCount: number;
  prizeFirst: number;
  prizeSecond: number;
  prizeThird: number;
  saturdayLabel: string;
  roomId: string;
  roomPassword: string;
  status: TournamentStatus;
  imageUrl: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TournamentRegistration {
  id: string;
  tournamentId: string;
  userId: string;
  userDisplayName: string;
  freeFireUid: string;
  playerName: string;
  detailsCompleted: boolean;
  paidAmount: number;
  slotNumber: number;
  status: 'registered' | 'cancelled';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DiscountTicket {
  id: string;
  userId: string;
  code: string;
  label: string;
  discountPercent: number;
  maxUses: number;
  usesRemaining: number;
  source: 'prime_milestone' | 'admin_grant' | 'prime_shop';
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type PrimePassRewardType =
  | 'diamants_bonus'
  | 'ticket_reduction'
  | 'acces_tournoi'
  | 'code_cadeau'
  | 'pass_vip';

export type PrimePassRarity = 'Rare' | 'Épique' | 'Légendaire' | 'Mythique';

export interface PrimeShopConfig {
  title: string;
  subtitle: string;
  enabled: boolean;
  prime2DrawPrice: number;
  prime3DrawPrice: number;
  updatedAt?: Timestamp;
  updatedBy?: string;
}

export interface PrimePass {
  id: string;
  title: string;
  description: string;
  rewardType: PrimePassRewardType;
  rewardValue: string;
  discountTicketPercent: number;
  rarity: PrimePassRarity;
  minPrimeLevel: 2 | 3;
  dropWeight: number;
  stock: number;
  imageUrl: string;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PrimePassClaim {
  id: string;
  userId: string;
  userName: string;
  freeFireUid: string;
  primeLevel: 2 | 3;
  passId: string;
  passTitle: string;
  rarity: PrimePassRarity;
  rewardType: PrimePassRewardType;
  rewardSummary: string;
  adminDeliveryNote: string;
  paidAmount: number;
  status: 'pending' | 'delivered';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  storeName: 'Leroi Store',
  heroTitle: 'Diamants Free Fire & Comptes d’Élite',
  heroSubtitle:
    'Recharges instantanées par ID joueur, tournois du samedi à cagnotte remplie et tickets de réduction Prime à 2 usages.',
  heroImageUrl: '/src/assets/images/hero_leroi_store_1796589570568.jpg',
  bannerNotice: 'Nouveau : Tournois du Samedi (remplissez la cannette) & Boutique Secrète Prime 2 et 3 !',
  currencySymbol: 'FCFA',
  prime1Threshold: 10000,
  prime2Threshold: 35000,
  prime3Threshold: 80000,
  prime3DiscountLow: 5,
  prime3DiscountMid: 10,
  prime3DiscountHigh: 15,
  contactEmail: 'support@leroistore.com',
};

export const DEFAULT_PRIME_SHOP_CONFIG: PrimeShopConfig = {
  title: 'Boutique Secrète Prime 2 & 3',
  subtitle:
    'Accès réservé aux membres Prime 2 et Prime 3 : tirez un Pass Admin Spécial aléatoire préparé par notre équipe.',
  enabled: true,
  prime2DrawPrice: 2500,
  prime3DrawPrice: 1500,
};

export const DEFAULT_DIAMOND_PACKS: Omit<DiamondPack, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'pack_100',
    title: 'Pack Éclaireur',
    diamonds: 100,
    bonusDiamonds: 10,
    price: 1000,
    imageUrl: '/src/assets/images/pack_diamonds_royal_1796589569890.jpg',
    featured: false,
    active: true,
    sortOrder: 1,
  },
  {
    id: 'pack_310',
    title: 'Pack Escouade',
    diamonds: 310,
    bonusDiamonds: 31,
    price: 3000,
    imageUrl: '/src/assets/images/pack_diamonds_royal_1796589569890.jpg',
    featured: false,
    active: true,
    sortOrder: 2,
  },
  {
    id: 'pack_520',
    title: 'Pack Héroïque',
    diamonds: 520,
    bonusDiamonds: 52,
    price: 5000,
    imageUrl: '/src/assets/images/pack_diamonds_royal_1796589569890.jpg',
    featured: true,
    active: true,
    sortOrder: 3,
  },
  {
    id: 'pack_1060',
    title: 'Pack Maître',
    diamonds: 1060,
    bonusDiamonds: 106,
    price: 10000,
    imageUrl: '/src/assets/images/pack_diamonds_cyber_1796590825581.jpg',
    featured: true,
    active: true,
    sortOrder: 4,
  },
  {
    id: 'pack_2180',
    title: 'Pack Grandmaster',
    diamonds: 2180,
    bonusDiamonds: 218,
    price: 19500,
    imageUrl: '/src/assets/images/pack_diamonds_cyber_1796590825581.jpg',
    featured: false,
    active: true,
    sortOrder: 5,
  },
  {
    id: 'pack_5600',
    title: 'Coffre Leroi Royal',
    diamonds: 5600,
    bonusDiamonds: 560,
    price: 49000,
    imageUrl: '/src/assets/images/pack_diamonds_cyber_1796590825581.jpg',
    featured: true,
    active: true,
    sortOrder: 6,
  },
];

export const DEFAULT_ACCOUNTS: Omit<AccountForSale, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'acc_grandmaster_01',
    title: 'Compte Grandmaster S12 · Katana Doré',
    description:
      'Compte certifié par Leroi Store avec passe d’élite historique, 420+ tenues rares, 7 armes Évo niveau max et changement de pseudo disponible.',
    rank: 'Grandmaster',
    level: 78,
    bundlesCount: 420,
    evoGunsCount: 7,
    price: 60000,
    photoUrls: ['/src/assets/images/account_grandmaster_bundle_1796589569919.jpg'],
    sellerType: 'admin',
    sellerId: 'leroi_official',
    sellerName: 'Leroi Store Officiel',
    status: 'available',
    buyerId: '',
  },
  {
    id: 'acc_crimson_02',
    title: 'Compte Samouraï Cramoisi · Full Evo',
    description:
      'Compte vérifié avec armure Cramoisi complète, AK Draco Niv. 7, MP40 Cobra Niv. 7 et plus de 280 ensembles exclusifs.',
    rank: 'Héroïque',
    level: 71,
    bundlesCount: 285,
    evoGunsCount: 5,
    price: 45000,
    photoUrls: ['/src/assets/images/account_crimson_samurai_1796589570734.jpg'],
    sellerType: 'admin',
    sellerId: 'leroi_official',
    sellerName: 'Leroi Store Officiel',
    status: 'available',
    buyerId: '',
  },
  {
    id: 'acc_cyber_03',
    title: 'Compte Cyber Phantom · Passe Vétéran',
    description:
      'Collection complète Cyber-Hood MK-IV, skins véhicules dorés, emote trône royal et historique vierge sécurisé.',
    rank: 'Maître',
    level: 66,
    bundlesCount: 210,
    evoGunsCount: 4,
    price: 32000,
    photoUrls: ['/src/assets/images/account_emerald_phantom_1796589570244.jpg'],
    sellerType: 'admin',
    sellerId: 'leroi_official',
    sellerName: 'Leroi Store Officiel',
    status: 'available',
    buyerId: '',
  },
];

export const DEFAULT_ANNOUNCEMENTS: Omit<Announcement, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'ann_prime_launch',
    title: 'Tickets de réduction à 2 usages',
    body: 'Chaque palier Prime (1, 2 et 3) vous offre un ticket de réduction valable pour 2 commandes. Les membres Prime 2 et 3 débloquent la boutique des Pass Admin aléatoires !',
    category: 'promo',
    imageUrl: '',
    active: true,
    authorId: 'leroi_official',
  },
  {
    id: 'ann_saturday_cup',
    title: 'Tournois du Samedi — Remplissez la cannette',
    body: 'Payez votre participation pour remplir la cannette du tournoi. Dès qu’elle est pleine, la salle ouvre le Samedi pour décrocher la cagnotte !',
    category: 'nouveaute',
    imageUrl: '',
    active: true,
    authorId: 'leroi_official',
  },
];

export const DEFAULT_TOURNAMENTS: Omit<Tournament, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'tour_saturday_squad',
    title: 'Leroi Cup Samedi · Bermuda Solo',
    description:
      'Payez votre entrée pour remplir la cannette du tournoi. Dès que la cannette atteint 100 %, le tournoi est confirmé pour le Samedi à 20h00.',
    mode: 'Solo',
    entryFee: 1000,
    targetPot: 20000,
    currentPot: 6000,
    maxParticipants: 20,
    participantsCount: 6,
    prizeFirst: 10000,
    prizeSecond: 5000,
    prizeThird: 2500,
    saturdayLabel: 'Samedi dès cannette remplie · 20h00',
    roomId: '',
    roomPassword: '',
    status: 'open',
    imageUrl: '/src/assets/images/hero_leroi_store_1796589570568.jpg',
    createdBy: 'leroi_official',
  },
];

export const DEFAULT_PRIME_PASSES: Omit<PrimePass, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'pass_ticket_20',
    title: 'Pass Ticket VIP -20% (2 usages)',
    description: 'Débloque instantanément un ticket de réduction de -20 % valable sur 2 commandes.',
    rewardType: 'ticket_reduction',
    rewardValue: 'Ticket -20 % crédité immédiatement (2 utilisations)',
    discountTicketPercent: 20,
    rarity: 'Rare',
    minPrimeLevel: 2,
    dropWeight: 45,
    stock: -1,
    imageUrl: '/src/assets/images/pack_diamonds_royal_1796589569890.jpg',
    active: true,
  },
  {
    id: 'pass_diamonds_520',
    title: 'Pass Recharge 520 Diamants Admin',
    description: 'Notre équipe crédite 520 Diamants bonus directement sur votre UID Free Fire.',
    rewardType: 'diamants_bonus',
    rewardValue: '520 Diamants livrés manuellement par l’équipe Admin',
    discountTicketPercent: 0,
    rarity: 'Épique',
    minPrimeLevel: 2,
    dropWeight: 30,
    stock: 20,
    imageUrl: '/src/assets/images/pack_diamonds_cyber_1796590825581.jpg',
    active: true,
  },
  {
    id: 'pass_tournoi_vip',
    title: 'Pass Invitation Tournoi Samedi',
    description: 'Place prioritaire ou code cadeau officiel offert par l’administration Leroi Store.',
    rewardType: 'acces_tournoi',
    rewardValue: 'Invitation spéciale Tournoi Samedi envoyée par l’admin',
    discountTicketPercent: 0,
    rarity: 'Légendaire',
    minPrimeLevel: 2,
    dropWeight: 18,
    stock: 15,
    imageUrl: '/src/assets/images/account_crimson_samurai_1796589570734.jpg',
    active: true,
  },
  {
    id: 'pass_mythic_vault',
    title: 'Pass Coffre Mythique Leroi (1 060 Diamants)',
    description: 'Récompense rare réservée aux membres Prime 3 lors des tirages VIP.',
    rewardType: 'pass_vip',
    rewardValue: '1 060 Diamants + Code Cadeau exclusif livré par l’admin',
    discountTicketPercent: 0,
    rarity: 'Mythique',
    minPrimeLevel: 3,
    dropWeight: 10,
    stock: 5,
    imageUrl: '/src/assets/images/account_grandmaster_bundle_1796589569919.jpg',
    active: true,
  },
];

export function getCurrentWeekKey(date = new Date()): string {
  const temp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getWeekResetCountdown(now = new Date()): string {
  const day = now.getUTCDay();
  const daysUntilNextMonday = day === 0 ? 1 : 8 - day;
  const nextReset = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilNextMonday, 0, 0, 0)
  );
  const diffMs = Math.max(0, nextReset.getTime() - now.getTime());
  const totalHours = Math.floor(diffMs / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return `${days}j ${hours}h`;
}

export function calculatePrimeLevel(totalSpent: number, settings: SiteSettings): PrimeLevel {
  if (totalSpent >= settings.prime3Threshold) return 3;
  if (totalSpent >= settings.prime2Threshold) return 2;
  if (totalSpent >= settings.prime1Threshold) return 1;
  return 0;
}

export function getPrimeMilestoneTicketPercent(level: 1 | 2 | 3, settings: SiteSettings): number {
  if (level === 1) return Math.min(50, Math.max(1, settings.prime3DiscountLow || 5));
  if (level === 2) return Math.min(50, Math.max(1, settings.prime3DiscountMid || 10));
  return Math.min(50, Math.max(1, settings.prime3DiscountHigh || 15));
}

export function formatMoney(amount: number, currencySymbol: string): string {
  const formatted = amount.toLocaleString('fr-FR', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currencySymbol}`;
}

export function maskEmail(email?: string): string {
  const raw = (email || '').trim();
  const atIdx = raw.indexOf('@');
  if (atIdx <= 0) return 'Compte vérifié';
  const local = raw.slice(0, atIdx);
  const domain = raw.slice(atIdx + 1);
  if (!domain) return 'Compte vérifié';
  const prefix = local.slice(0, local.length <= 2 ? 1 : 2);
  const suffix = local.length >= 5 ? local.slice(-1) : '';
  return `${prefix}***${suffix}@${domain}`.slice(0, 80);
}
