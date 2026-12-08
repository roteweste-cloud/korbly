import { Download, Loader2, RefreshCw, ShieldAlert, X } from 'lucide-react';
import type { AppUpdaterState } from '../hooks/useAppUpdater';

interface UpdateBannerProps {
  updater: AppUpdaterState;
}

export function UpdateBanner({ updater }: UpdateBannerProps) {
  const { status, latestVersion, progressPercent, bannerDismissed, error } = updater;

  if (bannerDismissed) return null;

  const visibleStatuses = new Set([
    'downloading',
    'applying',
    'ready-apk',
    'permission-required',
    'available',
    'pwa-updating',
  ]);
  if (!visibleStatuses.has(status)) return null;

  return (
    <div className="mx-auto mt-2 max-w-2xl px-3 lg:max-w-5xl">
      <div className="animate-pop-in flex flex-col gap-2 rounded-2xl border border-emerald-300/80 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950 shadow-sm dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {status === 'downloading' || status === 'applying' ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-600 dark:text-emerald-400" />
            ) : status === 'permission-required' ? (
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            ) : (
              <Download className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}

            <span className="font-bold">
              {status === 'downloading' &&
                `Update v${latestVersion ?? ''} wird heruntergeladen${progressPercent > 0 ? ` (${progressPercent} %)` : '...'}`}
              {status === 'applying' &&
                (updater.strategy === 'windows-installer'
                  ? `Installer für v${latestVersion ?? ''} wird gestartet...`
                  : updater.strategy === 'windows-portable'
                    ? `Portable-Update v${latestVersion ?? ''} wird eingespielt...`
                    : `Update v${latestVersion ?? ''} wird aktiviert...`)}
              {status === 'ready-apk' &&
                `Korbly v${latestVersion ?? ''} heruntergeladen — bereit zur Installation`}
              {status === 'permission-required' &&
                `Fast fertig: Einmalig „Apps aus dieser Quelle“ für Korbly erlauben`}
              {status === 'available' &&
                `Neue Version v${latestVersion ?? ''} auf GitHub verfügbar`}
              {status === 'pwa-updating' && `Neue App-Version ist bereit`}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {status === 'permission-required' && (
              <button
                type="button"
                onClick={() => void updater.openInstallSettings()}
                className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs active:scale-95"
              >
                Erlauben
              </button>
            )}
            {(status === 'ready-apk' || status === 'available' || status === 'pwa-updating') && (
              <button
                type="button"
                onClick={() => void updater.triggerInstall()}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs active:scale-95"
              >
                <RefreshCw className="h-3 w-3" />
                {status === 'pwa-updating' ? 'Neu laden' : 'Installieren'}
              </button>
            )}
            {status !== 'downloading' && status !== 'applying' && (
              <button
                type="button"
                onClick={updater.dismissBanner}
                aria-label="Update-Hinweis ausblenden"
                className="rounded-lg p-1 text-emerald-700/70 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {status === 'downloading' && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-200 dark:bg-emerald-900">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-200 dark:bg-emerald-400"
              style={{ width: `${Math.max(8, progressPercent)}%` }}
            />
          </div>
        )}

        {error && (
          <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
