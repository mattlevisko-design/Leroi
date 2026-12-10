import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Minus,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatMoney,
  type CartItem,
  type DiscountTicket,
  type PrimePass,
  type PrimePassClaim,
  type SiteSettings,
  type UserProfile,
} from '../types';
import {
  fetchOptGatewayConfig,
  fetchOptGatewayStatus,
  initiateOptGatewayPayment,
  OptGatewayError,
  placeOrderBatch,
  type OptGatewayConfigStatus,
} from '../services/storeService';
import {
  PlayerUidVerifier,
  type ServerRegion,
  type VerifiedPlayerState,
} from './PlayerUidVerifier';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  settings: SiteSettings;
  user: User | null;
  profile: UserProfile | null;
  discountTickets: DiscountTicket[];
  primePasses: PrimePass[];
  targetFreeFireUid: string;
  onTargetUidChange: (uid: string) => void;
  verifiedPlayer: VerifiedPlayerState;
  onVerifiedPlayerChange: (next: VerifiedPlayerState) => void;
  onRequireAuth: () => void;
  onOrderSuccess: () => Promise<void>;
  onOpenTournaments?: () => void;
}

const PAYMENT_METHODS = [
  'Page OPTGateway',
  'Airtel Money',
  'Moov',
  'MTN MoMo',
  'Orange Money',
  'illicocash',
  'Carte',
] as const;
const DIRECT_PUSH_METHODS = new Set<string>([
  'Airtel Money',
  'Moov',
  'MTN MoMo',
  'Orange Money',
  'illicocash',
]);
const PHONE_STORAGE_KEY = 'leroi_customer_phone';
const OPT_PENDING_STORAGE_KEY = 'leroi_optgateway_pending';

interface PendingOptGatewayState {
  mode: 'direct' | 'checkout';
  environment: 'sandbox' | 'live';
  transactionId?: string;
  sessionId?: string;
  checkoutUrl?: string;
  message?: string;
  amount: number;
  gatewayAmount?: number;
  currency: string;
  paymentMethod: string;
  deliveryRef: string;
  merchantReference: string;
  selectedTicketId?: string;
  cartSnapshot: CartItem[];
  createdAt?: number;
}

interface PaymentErrorDetails {
  message: string;
  code?: string;
  hint?: string;
  environment?: string;
  currency?: string;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  settings,
  user,
  profile,
  discountTickets,
  primePasses,
  targetFreeFireUid,
  onTargetUidChange,
  verifiedPlayer,
  onVerifiedPlayerChange,
  onRequireAuth,
  onOrderSuccess,
  onOpenTournaments,
}) => {
  const [freeFireUid, setFreeFireUid] = useState(targetFreeFireUid || profile?.freeFireUid || '');
  const [region, setRegion] = useState<ServerRegion>(verifiedPlayer.region || 'Afrique / MENA');
  const [paymentMethod, setPaymentMethod] = useState<(typeof PAYMENT_METHODS)[number]>('Page OPTGateway');
  const [gatewayCurrency, setGatewayCurrency] = useState<'XAF' | 'CDF' | 'USD'>('XAF');
  const [gatewayConfig, setGatewayConfig] = useState<OptGatewayConfigStatus | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');
  const [phone, setPhone] = useState(() => {
    try {
      return localStorage.getItem(PHONE_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [pendingPayment, setPendingPayment] = useState<PendingOptGatewayState | null>(() => {
    try {
      const raw = localStorage.getItem(OPT_PENDING_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PendingOptGatewayState;
      if (parsed.createdAt && Date.now() - parsed.createdAt > 2 * 60 * 60 * 1000) {
        localStorage.removeItem(OPT_PENDING_STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  });
  const [paymentError, setPaymentError] = useState<PaymentErrorDetails | null>(null);
  const [confirmedTotal, setConfirmedTotal] = useState<number | null>(null);
  const [confirmedMethod, setConfirmedMethod] = useState('');
  const [confirmedTournamentJoin, setConfirmedTournamentJoin] = useState(false);
  const [wonPassClaim, setWonPassClaim] = useState<PrimePassClaim | null>(null);
  const finalizingRef = useRef(false);
  const errorCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    fetchOptGatewayConfig()
      .then((cfg) => {
        setGatewayConfig(cfg);
        if (cfg.environment === 'live') {
          setGatewayCurrency('XAF');
        } else if (cfg.environment === 'sandbox') {
          setGatewayCurrency((prev) =>
            prev === 'XAF' ? cfg.sandboxDefaultCurrency || 'CDF' : prev
          );
        }
      })
      .catch(() => setGatewayConfig(null));
  }, [open]);

  useEffect(() => {
    if (paymentError && errorCardRef.current) {
      errorCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [paymentError]);

  useEffect(() => {
    try {
      if (pendingPayment) {
        localStorage.setItem(OPT_PENDING_STORAGE_KEY, JSON.stringify(pendingPayment));
      } else {
        localStorage.removeItem(OPT_PENDING_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [pendingPayment]);

  const usableTickets = discountTickets.filter((t) => t.active && t.usesRemaining > 0);
  const activeTicket = usableTickets.find((t) => t.id === selectedTicketId) || null;

  useEffect(() => {
    if (selectedTicketId && !usableTickets.some((t) => t.id === selectedTicketId)) {
      setSelectedTicketId('');
    }
  }, [selectedTicketId, usableTickets]);

  useEffect(() => {
    if (targetFreeFireUid) {
      setFreeFireUid(targetFreeFireUid);
    } else if (profile?.freeFireUid) {
      setFreeFireUid(profile.freeFireUid);
    }
  }, [targetFreeFireUid, profile?.freeFireUid]);

  const handlePhoneChange = (value: string) => {
    setPhone(value);
    try {
      localStorage.setItem(PHONE_STORAGE_KEY, value);
    } catch {
      // Ignore storage errors
    }
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountPct = activeTicket ? activeTicket.discountPercent : 0;
  const discountAmount = Number(((subtotal * discountPct) / 100).toFixed(2));
  const finalTotal = Number((subtotal - discountAmount).toFixed(2));
  const hasAccounts = cart.some((item) => item.itemType === 'account');
  const hasDiamonds = cart.some((item) => item.itemType === 'diamonds');
  const hasTournaments = cart.some((item) => item.itemType === 'tournament');
  const onlyTournamentsOrPass = cart.every(
    (item) => item.itemType === 'tournament' || item.itemType === 'prime_pass'
  );
  const isUidMatch = verifiedPlayer.uid === freeFireUid.trim();
  const isDirectPush = DIRECT_PUSH_METHODS.has(paymentMethod);
  const showPhoneInput = isDirectPush;
  const isSandbox = gatewayConfig?.environment === 'sandbox';
  const isLive = gatewayConfig?.environment === 'live';
  const effectiveGatewayCurrency: 'XAF' | 'CDF' | 'USD' = isLive ? 'XAF' : gatewayCurrency;
  const sandboxRates = gatewayConfig?.sandboxRatesFromXaf || { CDF: 4.65, USD: 1 / 600 };
  const cdfConvertedAmount = Math.max(1000, Math.round(finalTotal * sandboxRates.CDF));
  const usdConvertedAmount = Math.max(1, Number((finalTotal * sandboxRates.USD).toFixed(2)));
  const gatewayAmountToSend =
    isLive || effectiveGatewayCurrency === 'XAF'
      ? Math.max(100, Math.round(finalTotal))
      : effectiveGatewayCurrency === 'USD'
      ? usdConvertedAmount
      : cdfConvertedAmount;

  const finalizePaidOrder = useCallback(
    async (pending: PendingOptGatewayState) => {
      if (finalizingRef.current || !user || !profile) return;
      finalizingRef.current = true;
      try {
        const itemsToRecord = pending.cartSnapshot.length > 0 ? pending.cartSnapshot : cart;
        const ticketUsed = usableTickets.find((t) => t.id === pending.selectedTicketId) || null;
        const hadTournament = itemsToRecord.some((item) => item.itemType === 'tournament');
        const result = await placeOrderBatch({
          user,
          profile,
          cart: itemsToRecord,
          freeFireUid: pending.deliveryRef,
          settings,
          selectedTicket: ticketUsed,
          primePassesPool: primePasses,
        });
        setPendingPayment(null);
        setConfirmedTotal(pending.amount);
        setConfirmedMethod(pending.paymentMethod);
        setConfirmedTournamentJoin(hadTournament);
        setWonPassClaim(result.wonPassClaim || null);
        setSelectedTicketId('');
        onClearCart();
        if (window.location.search.includes('optgateway_return')) {
          window.history.replaceState({}, '', window.location.pathname);
        }
        await onOrderSuccess();
      } catch (err) {
        setPaymentError({
          message:
            err instanceof Error
              ? err.message
              : "Paiement validé, erreur d'enregistrement de commande.",
        });
      } finally {
        finalizingRef.current = false;
      }
    },
    [user, profile, cart, settings, usableTickets, primePasses, onClearCart, onOrderSuccess]
  );

  const checkPendingPaymentStatus = useCallback(async () => {
    if (!pendingPayment || finalizingRef.current) return;
    const lookupId =
      pendingPayment.mode === 'checkout'
        ? pendingPayment.sessionId || pendingPayment.transactionId
        : pendingPayment.transactionId || pendingPayment.sessionId;
    if (!lookupId) return;

    setCheckingPayment(true);
    try {
      const res = await fetchOptGatewayStatus(
        lookupId,
        pendingPayment.mode === 'checkout' ? 'session' : 'payment',
        pendingPayment.merchantReference
      );
      if (res.status === 'paid') {
        await finalizePaidOrder(pendingPayment);
      } else if (res.status === 'failed' || res.status === 'expired' || res.status === 'cancelled') {
        setPendingPayment(null);
        setPaymentError({
          message: res.failureReason || `Paiement OPTGateway ${res.rawStatus}. Veuillez réessayer.`,
          environment: pendingPayment.environment,
          currency: pendingPayment.currency,
        });
      }
    } catch (err) {
      if (err instanceof OptGatewayError) {
        setPaymentError({
          message: err.message,
          code: err.code,
          hint: err.hint,
          environment: err.environment,
          currency: err.currency,
        });
      } else {
        setPaymentError({
          message:
            err instanceof Error ? err.message : 'Erreur lors de la vérification OPTGateway.',
        });
      }
    } finally {
      setCheckingPayment(false);
    }
  }, [pendingPayment, finalizePaidOrder]);

  useEffect(() => {
    if (!open || !pendingPayment) return;
    void checkPendingPaymentStatus();
    const interval = window.setInterval(() => {
      void checkPendingPaymentStatus();
    }, 3500);
    return () => window.clearInterval(interval);
  }, [open, pendingPayment, checkPendingPaymentStatus]);

  if (!open) return null;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) {
      onRequireAuth();
      return;
    }
    setPaymentError(null);
    const cleanUid = freeFireUid.trim();
    if (!onlyTournamentsOrPass && cleanUid.length < 4) {
      setPaymentError({
        message: 'Veuillez entrer un ID joueur Free Fire valide (minimum 4 caractères).',
      });
      return;
    }

    if (isDirectPush) {
      const digits = phone.replace(/[\s\-()]/g, '').replace(/^\+/, '');
      if (!/^\d{8,15}$/.test(digits)) {
        setPaymentError({
          message:
            'Entrez votre numéro Mobile Money avec indicatif pays (ex: +24107123456 ou +243810000000).',
        });
        return;
      }
    }

    if (isLive && effectiveGatewayCurrency !== 'XAF') {
      setPaymentError({
        message:
          'En mode Production, tous les paiements réels doivent rester exclusivement en XAF (aucune conversion automatique autorisée).',
        environment: 'live',
        currency: effectiveGatewayCurrency,
      });
      return;
    }

    const effectiveUid =
      cleanUid.length >= 4 ? cleanUid : profile.freeFireUid?.trim() || 'A_COMPLETER';

    const deliveryRef =
      cleanUid.length >= 4 && isUidMatch && verifiedPlayer.nickname
        ? `${cleanUid} (${verifiedPlayer.nickname})`
        : effectiveUid;

    const merchantReference = `LEROI-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const summaryTitle = cart.map((c) => `${c.title} x${c.quantity}`).join(', ').slice(0, 140);

    setSubmitting(true);
    try {
      const initiated = await initiateOptGatewayPayment({
        mode: isDirectPush ? 'direct' : 'checkout',
        amount: gatewayAmountToSend,
        currency: effectiveGatewayCurrency,
        paymentMethod,
        phone: showPhoneInput && phone.trim() ? phone.trim() : undefined,
        description: `Leroi Store: ${summaryTitle}`,
        merchantReference,
        customerName: profile.displayName || user.displayName || undefined,
        customerEmail: profile.email || user.email || undefined,
        metadata: {
          order_reference: merchantReference,
          user_id: user.uid,
          freefire_uid: effectiveUid,
          customer_phone: phone.trim() || undefined,
          ticket_id: activeTicket?.id || undefined,
          site_amount_xaf: finalTotal,
          site_currency: 'XAF',
          sandbox_converted_amount: gatewayAmountToSend,
          sandbox_currency: effectiveGatewayCurrency,
        },
      });

      setPendingPayment({
        mode: initiated.mode,
        environment: initiated.environment,
        transactionId: initiated.transactionId,
        sessionId: initiated.sessionId,
        checkoutUrl: initiated.checkoutUrl,
        message: initiated.message,
        amount: finalTotal,
        gatewayAmount: initiated.amount || gatewayAmountToSend,
        currency: initiated.currency || effectiveGatewayCurrency,
        paymentMethod,
        deliveryRef,
        merchantReference: initiated.reference || merchantReference,
        selectedTicketId: activeTicket?.id,
        cartSnapshot: cart,
        createdAt: Date.now(),
      });
    } catch (err) {
      if (err instanceof OptGatewayError) {
        setPaymentError({
          message: err.message,
          code: err.code,
          hint: err.hint,
          environment: err.environment || gatewayConfig?.environment,
          currency: err.currency || effectiveGatewayCurrency,
        });
      } else {
        setPaymentError({
          message: err instanceof Error ? err.message : "Erreur lors de l'envoi vers OPTGateway.",
          environment: gatewayConfig?.environment,
          currency: effectiveGatewayCurrency,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#12192B] border-l border-slate-400/20 h-full flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-400/15 flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F4F6FA]">Votre Panier</h2>
            <p className="text-xs text-[#38BDF8] font-medium">
              {cart.length} article{cart.length > 1 ? 's' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedTotal(null);
              setConfirmedTournamentJoin(false);
              setWonPassClaim(null);
              onClose();
            }}
            className="kg-btn-tactile p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Single Unified Scroll Area for Items + Form Inputs */}
        <form id="cart-checkout-form" onSubmit={handleCheckout} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {confirmedTotal !== null ? (
              <div className="bg-[#0B0F1A] border border-[#FF8A00]/45 rounded-2xl p-6 text-center space-y-4">
                <CheckCircle2 className="w-10 h-10 text-[#FF9500] mx-auto" />
                <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
                  Paiement validé & Commande confirmée
                </h3>
                <p className="text-sm text-slate-400">
                  Montant encaissé via OPTGateway ({confirmedMethod || paymentMethod}) :{' '}
                  <span className="font-mono-num text-[#F4F6FA] font-semibold">
                    {formatMoney(confirmedTotal, settings.currencySymbol)}
                  </span>
                  . Votre rang Prime et votre classement hebdomadaire ont été actualisés.
                </p>

                {wonPassClaim && (
                  <div className="p-4 rounded-xl bg-[#12192B] border border-[#FF9500]/40 text-left space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FF9500]">
                      <Sparkles className="w-4 h-4" />
                      <span>Pass Admin Aléatoire obtenu ({wonPassClaim.rarity})</span>
                    </div>
                    <p className="text-sm font-semibold text-[#F4F6FA]">{wonPassClaim.passTitle}</p>
                    <p className="text-xs text-slate-400">{wonPassClaim.rewardSummary}</p>
                  </div>
                )}

                {confirmedTournamentJoin && (
                  <div className="p-4 rounded-xl bg-[#12192B] border border-[#38BDF8]/40 text-left space-y-2">
                    <p className="text-xs font-semibold text-[#38BDF8]">
                      Place de tournoi réservée !
                    </p>
                    <p className="text-xs text-slate-300">
                      Vous êtes déjà inscrit. Rendez-vous dans l’onglet Tournois pour renseigner votre ID Free Fire et votre nom exact en jeu.
                    </p>
                    {onOpenTournaments && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmedTotal(null);
                          setConfirmedTournamentJoin(false);
                          onClose();
                          onOpenTournaments();
                        }}
                        className="kg-btn-blue w-full py-2 text-xs cursor-pointer"
                      >
                        Compléter mon ID & Nom dans Tournois
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setConfirmedTotal(null);
                    setConfirmedTournamentJoin(false);
                    setWonPassClaim(null);
                    onClose();
                  }}
                  className="kg-btn-primary px-5 py-2.5 text-sm cursor-pointer"
                >
                  Continuer mes achats
                </button>
              </div>
            ) : pendingPayment ? (
              <div className="bg-[#0B0F1A] border border-[#38BDF8]/40 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>OPTGateway ({pendingPayment.paymentMethod})</span>
                  </div>
                  <span className="text-[11px] font-mono-num text-[#FF9500] font-semibold">
                    {pendingPayment.environment === 'sandbox' ? 'Mode Test' : 'Live'}
                  </span>
                </div>

                <div className="space-y-1 text-xs text-slate-300">
                  <p>
                    Total commande :{' '}
                    <strong className="font-mono-num text-[#F4F6FA]">
                      {formatMoney(pendingPayment.amount, settings.currencySymbol)} (XAF)
                    </strong>
                  </p>
                  {pendingPayment.currency !== 'XAF' && (
                    <p>
                      Montant Test Sandbox envoyé :{' '}
                      <strong className="font-mono-num text-[#FF9500]">
                        {(pendingPayment.gatewayAmount ?? pendingPayment.amount).toLocaleString('fr-FR')}{' '}
                        {pendingPayment.currency}
                      </strong>
                    </p>
                  )}
                  <p className="text-[11px] font-mono-num text-slate-400 truncate">
                    Réf : {pendingPayment.merchantReference}
                  </p>
                  {(pendingPayment.sessionId || pendingPayment.transactionId) && (
                    <p className="text-[11px] font-mono-num text-slate-400 truncate">
                      ID OPTGateway : {pendingPayment.sessionId || pendingPayment.transactionId}
                    </p>
                  )}
                </div>

                {pendingPayment.message && (
                  <p className="text-xs text-slate-300 bg-[#12192B] border border-slate-400/15 rounded-xl p-3 leading-relaxed">
                    {pendingPayment.message}
                  </p>
                )}

                {pendingPayment.environment === 'sandbox' && pendingPayment.currency === 'XAF' && (
                  <div className="p-3 rounded-xl bg-[#FF6B00]/10 border border-[#FF9500]/35 text-[11px] text-amber-200 leading-relaxed">
                    <strong className="text-[#FF9500]">Information Sandbox :</strong> la session a été créée en{' '}
                    <span className="font-mono-num">XAF</span> (devise officielle du site), mais le fournisseur Sandbox OPTGateway peut afficher{' '}
                    « Le fournisseur sandbox ne gère pas la devise XAF » au paiement. Pour tester le parcours en Sandbox sans conversion sur les paiements réels, annulez et choisissez{' '}
                    <span className="font-mono-num">CDF</span> ou <span className="font-mono-num">USD</span>.
                  </div>
                )}

                {paymentError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/35 text-xs text-red-200 space-y-1">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <p className="leading-relaxed">{paymentError.message}</p>
                    </div>
                    {paymentError.hint && (
                      <p className="text-[11px] text-slate-300 pl-6 leading-relaxed">{paymentError.hint}</p>
                    )}
                  </div>
                )}

                {pendingPayment.checkoutUrl ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-400">
                      Cliquez ci-dessous pour ouvrir la page sécurisée OPTGateway et effectuer le test de paiement, puis revenez ici.
                    </p>
                    <a
                      href={pendingPayment.checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="kg-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs whitespace-nowrap"
                    >
                      <span>Ouvrir la page OPTGateway</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-[#38BDF8]">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>En attente de validation OPTGateway...</span>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2 border-t border-slate-400/15">
                  <button
                    type="button"
                    disabled={checkingPayment}
                    onClick={() => void checkPendingPaymentStatus()}
                    className="kg-btn-blue flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingPayment ? 'animate-spin' : ''}`} />
                    <span>{checkingPayment ? 'Vérification...' : 'Vérifier le paiement'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingPayment(null)}
                    className="kg-btn-secondary px-3 py-2 text-xs font-medium cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            ) : cart.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Votre panier est vide. Ajoutez des diamants, un pass VIP ou une place de tournoi pour commencer.
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      className="bg-[#0B0F1A] border border-slate-400/15 rounded-xl p-4 flex items-center gap-4"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-lg object-cover shrink-0 border border-slate-400/20"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="text-sm font-semibold text-[#F4F6FA] truncate">{item.title}</p>
                        <p className="text-xs text-slate-400 truncate">{item.subtitle}</p>
                        <p className="font-mono-num text-sm text-[#FF9500] font-semibold">
                          {formatMoney(item.price * item.quantity, settings.currencySymbol)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          className="kg-btn-tactile text-slate-400 hover:text-red-400 cursor-pointer"
                          aria-label="Retirer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        {item.itemType === 'diamonds' && (
                          <div className="inline-flex items-center gap-1.5 bg-[#12192B] border border-slate-400/20 rounded-lg px-1.5 py-1">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, -1)}
                              className="kg-btn-tactile p-0.5 text-slate-400 hover:text-white cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono-num text-xs px-1 text-[#F4F6FA]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, 1)}
                              className="kg-btn-tactile p-0.5 text-slate-400 hover:text-white cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {paymentError && (
                  <div
                    ref={errorCardRef}
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/35 space-y-2 text-xs text-red-200"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <p className="font-semibold text-red-200">
                            {paymentError.currency || paymentError.hint
                              ? 'Erreur de paiement OPTGateway'
                              : 'Vérification requise'}
                          </p>
                          <p className="text-red-300 leading-relaxed">{paymentError.message}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPaymentError(null)}
                        className="text-red-300/70 hover:text-red-100 p-0.5 cursor-pointer"
                        aria-label="Fermer l'erreur"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {(paymentError.environment || paymentError.currency || paymentError.code) && (
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono-num text-red-300/90 pl-6">
                        {paymentError.environment && (
                          <span>
                            Mode : {paymentError.environment === 'live' ? 'Production' : 'Sandbox'}
                          </span>
                        )}
                        {paymentError.currency && <span>Devise envoyée : {paymentError.currency}</span>}
                        {paymentError.code && <span>Code : {paymentError.code}</span>}
                      </div>
                    )}

                    {paymentError.hint && (
                      <p className="text-[11px] text-slate-200 bg-[#0B0F1A]/80 border border-red-400/20 rounded-lg p-2.5 leading-relaxed ml-6">
                        {paymentError.hint}
                      </p>
                    )}

                    {isSandbox &&
                      (paymentError.currency === 'XAF' ||
                        /xaf|devise|sandbox|fournisseur/i.test(paymentError.message)) && (
                        <div className="flex flex-wrap gap-2 pl-6 pt-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setGatewayCurrency('CDF');
                              setPaymentError(null);
                            }}
                            className="kg-btn-blue px-2.5 py-1.5 text-[11px] cursor-pointer"
                          >
                            Tester en CDF (Sandbox)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setGatewayCurrency('USD');
                              setPaymentError(null);
                            }}
                            className="kg-btn-secondary px-2.5 py-1.5 text-[11px] cursor-pointer"
                          >
                            Tester en USD (Sandbox)
                          </button>
                        </div>
                      )}
                  </div>
                )}

                {/* Free Fire UID section */}
                <div className="pt-2 border-t border-slate-400/15">
                  {hasDiamonds ? (
                    <PlayerUidVerifier
                      compact
                      label="ID Joueur Free Fire (UID)"
                      uid={freeFireUid}
                      region={region}
                      verifiedPlayer={verifiedPlayer}
                      onUidChange={(nextUid) => {
                        setFreeFireUid(nextUid);
                        onTargetUidChange(nextUid);
                      }}
                      onRegionChange={setRegion}
                      onVerifiedChange={onVerifiedPlayerChange}
                    />
                  ) : (
                    <>
                      <label className="block text-xs text-slate-300 mb-1.5">
                        {onlyTournamentsOrPass
                          ? 'ID Free Fire (optionnel maintenant, modifiable ensuite)'
                          : 'ID Free Fire ou Contact livraison (min. 4 car.)'}
                      </label>
                      <input
                        type="text"
                        required={!onlyTournamentsOrPass}
                        minLength={onlyTournamentsOrPass ? 0 : 4}
                        maxLength={32}
                        value={freeFireUid}
                        onChange={(e) => {
                          setFreeFireUid(e.target.value);
                          onTargetUidChange(e.target.value);
                        }}
                        placeholder="Ex: 1849203941"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                      />
                    </>
                  )}
                  {hasTournaments && (
                    <p className="text-[11px] text-[#38BDF8] mt-1.5">
                      Après paiement, votre place est réservée : il ne restera qu’à confirmer votre ID et votre nom exact dans Tournois.
                    </p>
                  )}
                  {hasAccounts && user?.email && (
                    <p className="text-[11px] text-[#38BDF8] mt-1.5">
                      Les accès du compte acheté seront envoyés sur {user.email}.
                    </p>
                  )}
                </div>

                {/* 2-Use Discount Tickets Selector */}
                {user && (
                  <div className="space-y-2 pt-2 border-t border-slate-400/15">
                    <label className="flex items-center justify-between text-xs text-slate-300 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Ticket className="w-3.5 h-3.5 text-[#FF9500]" />
                        <span>Ticket de réduction (2 usages)</span>
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-400">
                        {usableTickets.length} disponible{usableTickets.length > 1 ? 's' : ''}
                      </span>
                    </label>
                    {usableTickets.length === 0 ? (
                      <p className="text-[11px] text-slate-400">
                        Aucun ticket actif. Débloquez des tickets à 2 usages via les paliers Prime ou la Boutique Prime 2 & 3.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {usableTickets.map((t) => {
                          const isSelected = selectedTicketId === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setSelectedTicketId(isSelected ? '' : t.id)}
                              className={`kg-btn-tactile w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#FF6B00]/15 border-[#FF9500] text-[#F4F6FA]'
                                  : 'bg-[#0B0F1A] border-slate-400/20 text-slate-300 hover:border-[#38BDF8]/50'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold truncate">{t.label}</p>
                                <p className="text-[11px] text-slate-400 font-mono-num">
                                  Code : {t.code} · {t.usesRemaining}/{t.maxUses} usage(s) restant(s)
                                </p>
                              </div>
                              <span className="font-mono-num text-xs font-bold text-[#FF9500] shrink-0">
                                -{t.discountPercent}%
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Payment Method + Currency + Phone (OPTGateway) */}
                <div className="space-y-2.5 pt-2 border-t border-slate-400/15">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                      <Smartphone className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Moyen de paiement (OPTGateway)</span>
                    </label>
                    {gatewayConfig && (
                      <span
                        className={`text-[11px] font-mono-num font-semibold ${
                          gatewayConfig.configured ? 'text-emerald-400' : 'text-[#FF9500]'
                        }`}
                      >
                        {gatewayConfig.configured
                          ? isSandbox
                            ? 'Sandbox (Test)'
                            : 'Production (XAF)'
                          : 'Clé requise'}
                      </span>
                    )}
                  </div>

                  {gatewayConfig && !gatewayConfig.configured && (
                    <p className="text-[11px] text-[#FF9500] bg-[#FF6B00]/10 border border-[#FF6B00]/30 rounded-xl p-2.5">
                      Clé OPTGateway non détectée dans les secrets du serveur (`OPTGATEWAY_API_KEY`). Si vous venez de l’ajouter, redémarrez l’aperçu.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {PAYMENT_METHODS.map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(method);
                          setPaymentError(null);
                        }}
                        className={`kg-btn-tactile px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          paymentMethod === method
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-[#0B0F1A] border border-slate-400/20 text-slate-300 hover:text-white'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>

                  {/* Sandbox vs Production Currency Parameters */}
                  <div className="rounded-xl bg-[#0B0F1A] border border-slate-400/15 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-400">Devise officielle du site :</span>
                      <span className="font-mono-num font-semibold text-[#FF9500]">
                        XAF (FCFA) · Officiel
                      </span>
                    </div>

                    {isLive ? (
                      <p className="text-[11px] text-emerald-300/90 leading-relaxed">
                        Mode Production actif : tous les paiements réels sont envoyés strictement en{' '}
                        <strong className="font-mono-num">XAF</strong>, sans aucune conversion automatique.
                      </p>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-300">
                            Devise Test Sandbox :
                          </span>
                          <select
                            value={effectiveGatewayCurrency}
                            onChange={(e) => {
                              setGatewayCurrency(e.target.value as 'XAF' | 'CDF' | 'USD');
                              setPaymentError(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#12192B] border border-slate-400/25 text-xs font-mono-num text-[#F4F6FA]"
                          >
                            <option value="CDF">CDF (Test Sandbox · {cdfConvertedAmount.toLocaleString('fr-FR')} CDF)</option>
                            <option value="USD">USD (Test Sandbox · {usdConvertedAmount.toFixed(2)} USD)</option>
                            <option value="XAF">XAF (Officiel · non géré en Sandbox)</option>
                          </select>
                        </div>
                        {effectiveGatewayCurrency !== 'XAF' ? (
                          <p className="text-[11px] text-emerald-300/90 leading-relaxed">
                            Conversion temporaire pour le test Sandbox :{' '}
                            <strong className="font-mono-num">
                              {formatMoney(finalTotal, settings.currencySymbol)}
                            </strong>{' '}
                            ={' '}
                            <strong className="font-mono-num text-[#F4F6FA]">
                              {gatewayAmountToSend.toLocaleString('fr-FR')} {effectiveGatewayCurrency}
                            </strong>{' '}
                            ({effectiveGatewayCurrency === 'CDF' ? '1 XAF ≈ 4,65 CDF' : '1 USD = 600 XAF'}).
                            En Production réelle, aucune conversion n’est appliquée (XAF direct).
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            En Sandbox, OPTGateway accepte uniquement{' '}
                            <strong className="text-slate-200 font-mono-num">CDF</strong> ou{' '}
                            <strong className="text-slate-200 font-mono-num">USD</strong>.
                          </p>
                        )}
                      </>
                    )}
                  </div>

                  {showPhoneInput ? (
                    <div className="pt-1 space-y-1.5">
                      <label htmlFor="optgateway-phone" className="flex items-center gap-1.5 text-xs text-slate-200 font-medium">
                        <Phone className="w-3.5 h-3.5 text-[#FF8A00]" />
                        <span>Numéro de téléphone {paymentMethod}</span>
                      </label>
                      <input
                        id="optgateway-phone"
                        name="customerPhone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        required={isDirectPush}
                        value={phone}
                        onChange={(e) => handlePhoneChange(e.target.value)}
                        placeholder="+24107123456"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/25 text-sm font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
                      />
                      <p className="text-[11px] text-slate-400">
                        Indiquez l’indicatif pays sans espaces (ex : +24107123456 Gabon, +243810000000 RDC, +237691234567 Cameroun).
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      Une page de paiement sécurisée OPTGateway (Mobile Money, illicocash, Visa/Mastercard) sera générée.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Pinned Bottom Summary & Submit Bar */}
          {cart.length > 0 && confirmedTotal === null && !pendingPayment && (
            <div className="p-5 border-t border-slate-400/15 space-y-3 bg-[#0B0F1A]/95 shrink-0">
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Sous-total</span>
                  <span className="font-mono-num">{formatMoney(subtotal, settings.currencySymbol)}</span>
                </div>

                {discountPct > 0 && activeTicket && (
                  <div className="flex justify-between items-center text-[#FF9500]">
                    <span className="inline-flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5" />
                      <span>
                        {activeTicket.code} (-{discountPct}% · 1 usage consommé)
                      </span>
                    </span>
                    <span className="font-mono-num">
                      -{formatMoney(discountAmount, settings.currencySymbol)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between font-display text-base font-bold text-[#F4F6FA] pt-1.5 border-t border-slate-400/15">
                  <span>Total à régler</span>
                  <span className="font-mono-num text-[#FF9500]">
                    {formatMoney(finalTotal, settings.currencySymbol)}
                  </span>
                </div>

                {isSandbox && effectiveGatewayCurrency !== 'XAF' && (
                  <div className="flex justify-between items-center text-[11px] text-[#38BDF8]">
                    <span>Conversion Test Sandbox OPTGateway</span>
                    <span className="font-mono-num font-semibold">
                      {gatewayAmountToSend.toLocaleString('fr-FR')} {effectiveGatewayCurrency}
                    </span>
                  </div>
                )}
              </div>

              {paymentError && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-500/15 border border-red-500/35 text-[11px] text-red-200">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <span className="flex-1 line-clamp-2">{paymentError.message}</span>
                </div>
              )}

              {user ? (
                <button
                  type="submit"
                  disabled={submitting}
                  className="kg-btn-primary w-full py-3 text-sm disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Connexion à OPTGateway...'
                    : isDirectPush
                    ? `Payer via ${paymentMethod} (OPTGateway)`
                    : `Ouvrir le paiement OPTGateway (${paymentMethod})`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="kg-btn-blue w-full py-3 text-sm cursor-pointer"
                >
                  Se connecter avec Google pour commander
                </button>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
