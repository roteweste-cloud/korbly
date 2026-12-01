import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/app';
import {
  decideUpdateStrategy,
  isNativeAndroid,
  isNewerVersion,
  KorblyUpdater,
  parseGithubReleaseToManifest,
  parseUpdateManifest,
  type UpdateManifest,
  type UpdateStrategy,
} from '../services/update/githubUpdater';

export type UpdaterStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'applying'
  | 'ready-apk'
  | 'permission-required'
  | 'pwa-updating'
  | 'error';

export interface AppUpdaterState {
  currentVersion: string;
  status: UpdaterStatus;
  latestVersion: string | null;
  strategy: UpdateStrategy;
  progressPercent: number;
  lastCheckedAt: number | null;
  error: string | null;
  bannerDismissed: boolean;
  isNative: boolean;
  checkForUpdates: (opts?: { manual?: boolean }) => Promise<void>;
  triggerInstall: () => Promise<void>;
  openInstallSettings: () => Promise<void>;
  dismissBanner: () => void;
}

export function useAppUpdater(autoUpdateEnabled: boolean): AppUpdaterState {
  const native = isNativeAndroid();

  const [currentVersion, setCurrentVersion] = useState<string>(APP_CONFIG.version);
  const [status, setStatus] = useState<UpdaterStatus>('idle');
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [strategy, setStrategy] = useState<UpdateStrategy>('up-to-date');
  const [progressPercent, setProgressPercent] = useState(0);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const pendingManifestRef = useRef<UpdateManifest | null>(null);
  const apkVersionCodeRef = useRef<number>(4);
  const effectiveVersionRef = useRef<string>(APP_CONFIG.version);
  const lastCheckAttemptRef = useRef<number>(0);
  const checkingRef = useRef<boolean>(false);
  const autoUpdateRef = useRef<boolean>(autoUpdateEnabled);
  autoUpdateRef.current = autoUpdateEnabled;
  const statusRef = useRef<UpdaterStatus>(status);
  statusRef.current = status;

  const applyUpdateWithStrategy = useCallback(
    async (manifest: UpdateManifest, chosenStrategy: UpdateStrategy) => {
      if (chosenStrategy === 'ota-web' && manifest.webBundleUrl) {
        setStatus('downloading');
        setProgressPercent(0);
        setBannerDismissed(false);
        await KorblyUpdater.downloadAndApplyWebBundle({
          url: manifest.webBundleUrl,
          sha256: manifest.webBundleSha256 ?? '',
          version: manifest.version,
        });
        setStatus('applying');
        return;
      }

      if (chosenStrategy === 'native-apk' && manifest.apkUrl) {
        setStatus('downloading');
        setProgressPercent(0);
        setBannerDismissed(false);
        const res = await KorblyUpdater.downloadAndInstallApk({
          url: manifest.apkUrl,
          sha256: manifest.apkSha256 ?? '',
          fileName: manifest.apkName ?? `Korbly-v${manifest.version}.apk`,
        });
        if (res.status === 'permission_required') {
          setStatus('permission-required');
        } else {
          setStatus('ready-apk');
        }
      }
    },
    [],
  );

  const checkForUpdates = useCallback(
    async (opts?: { manual?: boolean }) => {
      const manual = Boolean(opts?.manual);
      if (checkingRef.current) return;
      const now = Date.now();
      if (!manual && now - lastCheckAttemptRef.current < APP_CONFIG.updateCheckIntervalMs) {
        return;
      }
      lastCheckAttemptRef.current = now;
      checkingRef.current = true;
      setError(null);
      if (manual) {
        setStatus('checking');
      }

      try {
        if (!native) {
          // Web / PWA: GitHub Release-Stand prüfen + ServiceWorker-Update anstoßen
          const resp = await fetch(APP_CONFIG.githubLatestReleaseApiUrl, {
            headers: { Accept: 'application/vnd.github+json' },
          });
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
          }
          const rawJson = await resp.text();
          const manifest = parseGithubReleaseToManifest(rawJson);
          setLastCheckedAt(Date.now());

          if (manifest && isNewerVersion(manifest.version, APP_CONFIG.version)) {
            setLatestVersion(manifest.version);
            setStrategy('ota-web');
            setStatus('available');
            setBannerDismissed(false);
            if ('serviceWorker' in navigator) {
              const reg = await navigator.serviceWorker.getRegistration();
              await reg?.update().catch(() => {});
            }
          } else {
            setLatestVersion(manifest?.version ?? APP_CONFIG.version);
            setStrategy('up-to-date');
            if (manual) setStatus('up-to-date');
          }
          return;
        }

        const appVer = await KorblyUpdater.getAppVersion();
        apkVersionCodeRef.current = appVer.versionCode;
        const installedVersion =
          isNewerVersion(appVer.effectiveVersion, APP_CONFIG.version)
            ? appVer.effectiveVersion
            : APP_CONFIG.version;
        effectiveVersionRef.current = installedVersion;
        setCurrentVersion(installedVersion);

        const res = await KorblyUpdater.fetchManifest({
          url: APP_CONFIG.updateManifestUrl,
          fallbackApiUrl: APP_CONFIG.githubLatestReleaseApiUrl,
        });
        setLastCheckedAt(Date.now());

        const manifest =
          res.source === 'manifest'
            ? parseUpdateManifest(res.body) ?? parseGithubReleaseToManifest(res.body)
            : parseGithubReleaseToManifest(res.body);

        if (!manifest) {
          setStrategy('up-to-date');
          if (manual) setStatus('up-to-date');
          return;
        }

        const nextStrategy = decideUpdateStrategy(manifest, {
          effectiveVersion: effectiveVersionRef.current,
          apkVersionCode: apkVersionCodeRef.current,
        });
        setLatestVersion(manifest.version);
        setStrategy(nextStrategy);

        if (nextStrategy === 'up-to-date') {
          pendingManifestRef.current = null;
          if (manual) setStatus('up-to-date');
          return;
        }

        pendingManifestRef.current = manifest;

        if (autoUpdateRef.current || manual) {
          await applyUpdateWithStrategy(manifest, nextStrategy);
        } else {
          setStatus('available');
          setBannerDismissed(false);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Update-Prüfung fehlgeschlagen';
        if (manual) {
          setError(msg);
          setStatus('error');
        }
      } finally {
        checkingRef.current = false;
      }
    },
    [applyUpdateWithStrategy, native],
  );

  const triggerInstall = useCallback(async () => {
    setError(null);
    try {
      if (!native) {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          await reg?.update().catch(() => {});
        }
        window.location.reload();
        return;
      }
      if (statusRef.current === 'ready-apk' || statusRef.current === 'permission-required') {
        const res = await KorblyUpdater.installPendingApk();
        if (res.status === 'permission_required') {
          setStatus('permission-required');
          return;
        }
        if (res.status === 'installer_launched') {
          setStatus('ready-apk');
          return;
        }
      }
      if (pendingManifestRef.current && strategy !== 'up-to-date') {
        await applyUpdateWithStrategy(pendingManifestRef.current, strategy);
      } else {
        await checkForUpdates({ manual: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Installation fehlgeschlagen');
      setStatus('error');
    }
  }, [applyUpdateWithStrategy, checkForUpdates, native, strategy]);

  const openInstallSettings = useCallback(async () => {
    if (!native) return;
    try {
      await KorblyUpdater.openInstallPermissionSettings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Einstellungen konnten nicht geöffnet werden');
    }
  }, [native]);

  // PWA Service Worker Auto-Update registrieren
  useEffect(() => {
    if (native) return;
    let active = true;
    void import('virtual:pwa-register')
      .then(({ registerSW }) => {
        if (!active) return;
        registerSW({
          immediate: true,
          onNeedRefresh() {
            setStatus('pwa-updating');
            setBannerDismissed(false);
          },
          onRegisteredSW(_url, registration) {
            if (registration) {
              window.setInterval(() => {
                void registration.update().catch(() => {});
              }, APP_CONFIG.updateCheckIntervalMs);
            }
          },
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [native]);

  // Native: Bundle bestätigen, Progress-Events & App-Resume-Checks registrieren
  useEffect(() => {
    if (!native) {
      if (autoUpdateEnabled) {
        const t = window.setTimeout(() => void checkForUpdates({ manual: false }), 2500);
        return () => window.clearTimeout(t);
      }
      return;
    }

    let cancelled = false;
    let removeProgress: (() => Promise<void>) | undefined;
    let removeAppState: (() => Promise<void>) | undefined;

    void KorblyUpdater.confirmBundleReady().catch(() => {});
    void KorblyUpdater.getAppVersion()
      .then((v) => {
        if (cancelled) return;
        apkVersionCodeRef.current = v.versionCode;
        const eff = isNewerVersion(v.effectiveVersion, APP_CONFIG.version)
          ? v.effectiveVersion
          : APP_CONFIG.version;
        effectiveVersionRef.current = eff;
        setCurrentVersion(eff);
      })
      .catch(() => {});

    void KorblyUpdater.addListener('updateProgress', (ev) => {
      if (!cancelled) {
        setProgressPercent(Math.max(0, Math.min(100, ev.percent)));
      }
    })
      .then((h) => {
        removeProgress = () => h.remove();
      })
      .catch(() => {});

    void import('@capacitor/app')
      .then(({ App }) =>
        App.addListener('appStateChange', ({ isActive }) => {
          if (!isActive || cancelled) return;
          if (statusRef.current === 'permission-required') {
            void KorblyUpdater.installPendingApk()
              .then((res) => {
                if (res.status === 'installer_launched') {
                  setStatus('ready-apk');
                }
              })
              .catch(() => {});
            return;
          }
          if (autoUpdateRef.current) {
            void checkForUpdates({ manual: false });
          }
        }),
      )
      .then((h) => {
        removeAppState = () => h.remove();
      })
      .catch(() => {});

    const startupTimer = autoUpdateEnabled
      ? window.setTimeout(() => void checkForUpdates({ manual: false }), 1500)
      : undefined;

    return () => {
      cancelled = true;
      if (startupTimer) window.clearTimeout(startupTimer);
      if (removeProgress) void removeProgress().catch(() => {});
      if (removeAppState) void removeAppState().catch(() => {});
    };
  }, [autoUpdateEnabled, checkForUpdates, native]);

  return {
    currentVersion,
    status,
    latestVersion,
    strategy,
    progressPercent,
    lastCheckedAt,
    error,
    bannerDismissed,
    isNative: native,
    checkForUpdates,
    triggerInstall,
    openInstallSettings,
    dismissBanner: () => setBannerDismissed(true),
  };
}
