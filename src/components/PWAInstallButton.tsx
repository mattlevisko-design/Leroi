import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { ApkConfig } from '../services/storeService';

interface PWAInstallButtonProps {
  apkConfig?: ApkConfig | null;
}

function formatApkSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ apkConfig }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const hasApk = Boolean(apkConfig?.available && apkConfig.downloadUrl);
  const isLocalApk = apkConfig?.sourceType === 'file';
  const sizeLabel = formatApkSize(apkConfig?.fileSizeBytes);

  if (isInstalled && !hasApk) {
    return null;
  }

  const handleCopyLink = async () => {
    try {
      const target = hasApk && apkConfig?.downloadUrl
        ? apkConfig.downloadUrl.startsWith('http')
          ? apkConfig.downloadUrl
          : `${window.location.origin}${apkConfig.downloadUrl}`
        : window.location.origin;
      await navigator.clipboard.writeText(target);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard unavailable in restricted frame
    }
  };

  if (isInstallable && !hasApk) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="kg-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#38BDF8] border-[#38BDF8]/40 whitespace-nowrap shrink-0 cursor-pointer"
        title="Installer Leroi Store sur votre mobile"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Installer l’app</span>
        <span className="sm:hidden">App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuideModal(true)}
        className={`kg-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
          hasApk
            ? 'text-[#FF9500] border-[#FF8A00]/45'
            : 'text-[#38BDF8] border-[#38BDF8]/35'
        }`}
        title={hasApk ? 'Télécharger l’application Android (.apk)' : 'Installer sur Android ou iPhone'}
      >
        {hasApk ? <Download className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
        <span className="hidden sm:inline">{hasApk ? 'Télécharger APK' : 'App Mobile'}</span>
        <span className="sm:hidden">{hasApk ? 'APK' : 'App'}</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="kg-panel rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-400/15 pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#FF9500]" />
                <h3 className="font-display text-lg font-semibold text-[#F4F6FA]">
                  {hasApk ? 'Télécharger Leroi Store (APK)' : 'Installer Leroi Store sur mobile'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="kg-btn-tactile p-1 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {hasApk && apkConfig && (
              <div className="rounded-xl bg-[#0B0F1A] border border-[#FF8A00]/35 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#FF9500]">
                    Application Android · v{apkConfig.version || '1.0.0'}
                  </span>
                  {sizeLabel && (
                    <span className="font-mono-num text-slate-400">{sizeLabel}</span>
                  )}
                </div>

                {apkConfig.notes && (
                  <p className="text-xs text-slate-300 leading-relaxed">{apkConfig.notes}</p>
                )}

                <a
                  href={apkConfig.downloadUrl}
                  download={isLocalApk ? apkConfig.fileName || 'Leroi-Store.apk' : undefined}
                  target={isLocalApk ? undefined : '_blank'}
                  rel={isLocalApk ? undefined : 'noopener noreferrer'}
                  className="kg-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold"
                >
                  <Download className="w-4 h-4" />
                  <span>Télécharger le fichier .apk</span>
                  {!isLocalApk && <ExternalLink className="w-3.5 h-3.5" />}
                </a>

                <ol className="list-decimal pl-5 space-y-1 text-[11px] text-slate-400">
                  <li>Appuyez sur <strong className="text-slate-200">Télécharger le fichier .apk</strong>.</li>
                  <li>Ouvrez le fichier téléchargé depuis vos notifications ou Téléchargements.</li>
                  <li>Autorisez l’installation sur votre téléphone puis validez <strong className="text-slate-200">Installer</strong>.</li>
                </ol>
              </div>
            )}

            {isIOS ? (
              <div className="space-y-2.5 text-sm text-slate-300 leading-relaxed">
                <p className="text-xs font-semibold text-[#38BDF8]">
                  Sur iPhone / iPad (Safari) :
                </p>
                <ol className="list-decimal pl-5 space-y-1.5 text-xs text-slate-300">
                  <li>
                    Appuyez sur le bouton <span className="text-[#F4F6FA] font-semibold inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 text-[#38BDF8]" /> Partager</span> en bas de Safari.
                  </li>
                  <li>
                    Faites défiler et choisissez <span className="text-[#F4F6FA] font-semibold">Sur l’écran d’accueil</span>.
                  </li>
                  <li>
                    Validez <span className="text-[#FF9500] font-semibold">Ajouter</span> pour lancer Leroi Store comme une application native.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-2.5 text-sm text-slate-300 leading-relaxed">
                {hasApk ? (
                  <p className="text-xs text-slate-400">
                    Ou installez directement sans fichier APK via Google Chrome :
                  </p>
                ) : (
                  <p className="text-xs text-slate-300">
                    Sur Android (Google Chrome), installez l’application directement sur votre téléphone :
                  </p>
                )}

                {isInstallable ? (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="kg-btn-blue w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Installer directement via Chrome</span>
                  </button>
                ) : (
                  <ol className="list-decimal pl-5 space-y-1.5 text-xs text-slate-300">
                    <li>
                      Ouvrez Leroi Store dans <span className="text-[#F4F6FA] font-semibold">Chrome sur Android</span>.
                    </li>
                    <li>
                      Touchez le menu <span className="text-[#F4F6FA] font-semibold">⋮</span> en haut à droite de Chrome.
                    </li>
                    <li>
                      Sélectionnez <span className="text-[#FF9500] font-semibold">Installer l’application</span> (ou « Ajouter à l’écran d’accueil »).
                    </li>
                  </ol>
                )}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="kg-btn-secondary flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Lien copié !</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>{hasApk ? 'Copier le lien APK' : 'Copier le lien'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="kg-btn-primary px-5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
