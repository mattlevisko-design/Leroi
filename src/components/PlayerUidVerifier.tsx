import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Crosshair, Globe, Loader2 } from 'lucide-react';
import { verifyPlayerUid } from '../services/storeService';

export type ServerRegion = 'Afrique / MENA' | 'Europe' | 'Global';

export interface VerifiedPlayerState {
  uid: string;
  nickname: string;
  region: ServerRegion;
  confirmed: boolean;
}

interface PlayerUidVerifierProps {
  uid: string;
  region: ServerRegion;
  verifiedPlayer: VerifiedPlayerState;
  onUidChange: (nextUid: string) => void;
  onRegionChange: (nextRegion: ServerRegion) => void;
  onVerifiedChange: (next: VerifiedPlayerState) => void;
  label?: string;
  compact?: boolean;
}

export const PlayerUidVerifier: React.FC<PlayerUidVerifierProps> = ({
  uid,
  region,
  verifiedPlayer,
  onUidChange,
  onRegionChange,
  onVerifiedChange,
  label = '1. ID Joueur Free Fire (UID)',
  compact = false,
}) => {
  const [checking, setChecking] = useState(false);
  const requestSeqRef = useRef(0);
  const onVerifiedChangeRef = useRef(onVerifiedChange);
  onVerifiedChangeRef.current = onVerifiedChange;

  const trimmedUid = uid.trim();
  const isValidFormat = /^\d{6,14}$/.test(trimmedUid);

  // Silent background player lookup on valid UID input
  useEffect(() => {
    if (!isValidFormat) {
      requestSeqRef.current += 1;
      setChecking(false);
      return;
    }

    if (
      verifiedPlayer.uid === trimmedUid &&
      verifiedPlayer.region === region &&
      verifiedPlayer.confirmed
    ) {
      return;
    }

    const reqId = ++requestSeqRef.current;
    const timer = window.setTimeout(async () => {
      setChecking(true);
      try {
        const res = await verifyPlayerUid(trimmedUid, region);
        if (requestSeqRef.current !== reqId) return;
        onVerifiedChangeRef.current({
          uid: res.uid,
          nickname: res.found && res.nickname ? res.nickname : '',
          region,
          confirmed: true,
        });
      } catch {
        if (requestSeqRef.current !== reqId) return;
        onVerifiedChangeRef.current({
          uid: trimmedUid,
          nickname: '',
          region,
          confirmed: true,
        });
      } finally {
        if (requestSeqRef.current === reqId) {
          setChecking(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [trimmedUid, region, isValidFormat, verifiedPlayer.uid, verifiedPlayer.region, verifiedPlayer.confirmed]);

  const handleUidInput = (val: string) => {
    const cleaned = val.replace(/\s+/g, '').slice(0, 32);
    onUidChange(cleaned);
  };

  const resolvedNickname =
    isValidFormat && verifiedPlayer.uid === trimmedUid ? verifiedPlayer.nickname : '';

  return (
    <div className={`space-y-2.5 ${compact ? '' : 'kg-panel rounded-2xl p-4'}`}>
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-7 space-y-1.5">
          <label
            htmlFor={compact ? 'ff-uid-cart' : 'ff-uid-quick'}
            className="flex items-center gap-1.5 text-xs text-slate-300 font-medium"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#FF8A00]" />
            <span>{label}</span>
          </label>
          <input
            id={compact ? 'ff-uid-cart' : 'ff-uid-quick'}
            type="text"
            inputMode="numeric"
            maxLength={32}
            value={uid}
            onChange={(e) => handleUidInput(e.target.value)}
            placeholder="Ex: 1849203941"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-sm font-mono-num text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
          />
        </div>

        <div className="sm:col-span-5 space-y-1.5">
          <label
            htmlFor={compact ? 'ff-region-cart' : 'ff-region-select'}
            className="flex items-center gap-1.5 text-xs text-slate-300 font-medium"
          >
            <Globe className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Serveur</span>
          </label>
          <select
            id={compact ? 'ff-region-cart' : 'ff-region-select'}
            value={region}
            onChange={(e) => onRegionChange(e.target.value as ServerRegion)}
            className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F1A] border border-slate-400/20 text-xs font-medium text-[#F4F6FA] focus:outline-none focus:border-[#38BDF8]"
          >
            <option value="Afrique / MENA">Afrique / MENA</option>
            <option value="Europe">Europe</option>
            <option value="Global">Global</option>
          </select>
        </div>
      </div>

      {checking && (
        <div className="flex items-center gap-2 text-xs text-[#38BDF8]">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>Vérification de l’ID {trimmedUid}...</span>
        </div>
      )}

      {!checking && resolvedNickname && (
        <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>
            Joueur : <strong className="text-[#F4F6FA]">{resolvedNickname}</strong>
          </span>
        </div>
      )}
    </div>
  );
};
