import React from 'react';
import { formatMoney, type PrimeLevel, type SiteSettings } from '../types';

interface PrimeDiamondLogoProps {
  level: PrimeLevel;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export const PrimeDiamondLogo: React.FC<PrimeDiamondLogoProps> = ({
  level,
  size = 'md',
  showLabel = true,
}) => {
  const dim = size === 'sm' ? 20 : size === 'lg' ? 40 : 28;
  const labelText = level === 0 ? 'Standard' : `Prime ${level}`;

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label={labelText}
      >
        <defs>
          <linearGradient id={`goldGrad-${size}-${level}`} x1="6" y1="6" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={level === 0 ? '#94A3B8' : '#FFF1B8'} />
            <stop offset="45%" stopColor={level === 0 ? '#64748B' : '#FF9500'} />
            <stop offset="100%" stopColor={level === 0 ? '#334155' : '#B45309'} />
          </linearGradient>
          <linearGradient id={`goldFacet-${size}-${level}`} x1="20" y1="10" x2="20" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={level === 0 ? '#CBD5E1' : '#FFE488'} />
            <stop offset="100%" stopColor={level === 0 ? '#475569' : '#D97706'} />
          </linearGradient>
        </defs>

        {level === 3 && (
          <path
            d="M12 10L15.5 4.5L20 8.5L24.5 4.5L28 10H12Z"
            fill="#FF9500"
            stroke="#92400E"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        )}

        {level >= 2 && (
          <path
            d="M5 17L2 20L5 23M35 17L38 20L35 23"
            stroke="#FF9500"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        <path
          d="M11 12H29L35 19.5L20 35.5L5 19.5L11 12Z"
          fill={`url(#goldGrad-${size}-${level})`}
          stroke={level === 0 ? '#94A3B8' : '#FDE68A'}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        <path
          d="M5 19.5H35M11 12L15 19.5L20 35.5L25 19.5L29 12M15 19.5L20 12L25 19.5"
          stroke={level === 0 ? '#1E293B' : '#78350F'}
          strokeOpacity="0.65"
          strokeWidth="1"
          strokeLinejoin="round"
        />

        <path
          d="M15 19.5L20 12L25 19.5L20 35.5L15 19.5Z"
          fill={`url(#goldFacet-${size}-${level})`}
          fillOpacity="0.45"
        />

        {level > 0 && (
          <text
            x="20"
            y="24"
            textAnchor="middle"
            fill="#1A1303"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {level}
          </text>
        )}
      </svg>
      {showLabel && (
        <span
          className={`text-xs font-semibold tracking-wide ${
            level === 0 ? 'text-slate-400' : 'text-[#FF9500]'
          }`}
        >
          {labelText}
        </span>
      )}
    </span>
  );
};

interface PrimeProgressCardProps {
  totalSpent: number;
  primeLevel: PrimeLevel;
  settings: SiteSettings;
}

export const PrimeProgressCard: React.FC<PrimeProgressCardProps> = ({
  totalSpent,
  primeLevel,
  settings,
}) => {
  const nextThreshold =
    primeLevel === 0
      ? settings.prime1Threshold
      : primeLevel === 1
      ? settings.prime2Threshold
      : settings.prime3Threshold;

  const progressPct =
    primeLevel === 3
      ? 100
      : Math.min(100, Math.round((totalSpent / Math.max(1, nextThreshold)) * 100));

  const remaining = Math.max(0, nextThreshold - totalSpent);

  return (
    <div className="kg-panel rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <PrimeDiamondLogo level={primeLevel} size="lg" showLabel={false} />
          <div>
            <p className="text-xs text-[#38BDF8] font-medium">Statut fidélité Diamant Doré</p>
            <h3 className="font-display text-xl font-semibold text-[#F4F6FA]">
              {primeLevel === 0 ? 'Membre Standard' : `Rang Prime ${primeLevel}`}
            </h3>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">Total cumulé sur la boutique</p>
          <p className="font-mono-num text-lg font-bold text-[#FF9500]">
            {formatMoney(totalSpent, settings.currencySymbol)}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            {primeLevel < 3
              ? `Progression vers Prime ${primeLevel + 1}`
              : 'Niveau maximum Prime 3 atteint — Boutique VIP & Tickets débloqués'}
          </span>
          <span className="font-mono-num text-[#F4F6FA]">{progressPct}%</span>
        </div>
        <div className="h-2.5 w-full bg-[#0B0F1A] rounded-full overflow-hidden border border-slate-400/15">
          <div
            className="h-full bg-gradient-to-r from-[#FF6B00] via-[#FF9500] to-[#FDE68A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {primeLevel < 3 && (
          <p className="text-xs text-slate-400">
            Encore{' '}
            <span className="font-mono-num text-[#F4F6FA] font-medium">
              {formatMoney(remaining, settings.currencySymbol)}
            </span>{' '}
            de dépenses pour atteindre Prime {primeLevel + 1}.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-400/15">
        <div className="space-y-1">
          <PrimeDiamondLogo level={1} size="sm" />
          <p className="text-xs text-slate-400">
            Dès <span className="font-mono-num text-[#F4F6FA]">{formatMoney(settings.prime1Threshold, settings.currencySymbol)}</span> · Ticket -{settings.prime3DiscountLow}% (2 usages)
          </p>
        </div>
        <div className="space-y-1">
          <PrimeDiamondLogo level={2} size="sm" />
          <p className="text-xs text-slate-400">
            Dès <span className="font-mono-num text-[#F4F6FA]">{formatMoney(settings.prime2Threshold, settings.currencySymbol)}</span> · Ticket -{settings.prime3DiscountMid}% (2 usages) + Boutique Prime
          </p>
        </div>
        <div className="space-y-1">
          <PrimeDiamondLogo level={3} size="sm" />
          <p className="text-xs text-slate-400">
            Dès <span className="font-mono-num text-[#F4F6FA]">{formatMoney(settings.prime3Threshold, settings.currencySymbol)}</span> · Ticket -{settings.prime3DiscountHigh}% (2 usages) + Pass Mythiques
          </p>
        </div>
      </div>
    </div>
  );
};
