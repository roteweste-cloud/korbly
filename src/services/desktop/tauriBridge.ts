export interface DesktopInfo {
  version: string;
  isPortable: boolean;
  arch: string;
  dataDir: string;
}

export interface DesktopUpdateProgress {
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

export interface DesktopManifestFetchResult {
  source: 'manifest' | 'github_api';
  body: string;
}

export interface DesktopDownloadResult {
  status: 'installer_launched' | 'portable_restarting' | string;
  filePath: string;
}

/**
 * Erkennt zuverlässig, ob Korbly innerhalb der Tauri-v2-Desktop-App läuft.
 * Auf Android (Capacitor) und im regulären Browser gibt dies immer `false` zurück.
 */
export function isTauriDesktop(): boolean {
  if (typeof window === 'undefined') return false;
  return '__TAURI_INTERNALS__' in window;
}

export async function getDesktopInfo(): Promise<DesktopInfo | null> {
  if (!isTauriDesktop()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<DesktopInfo>('get_desktop_info');
  } catch {
    return null;
  }
}

export async function fetchDesktopUpdateManifest(
  url: string,
  fallbackApiUrl?: string,
): Promise<DesktopManifestFetchResult> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<DesktopManifestFetchResult>('fetch_update_manifest', {
    url,
    fallbackApiUrl: fallbackApiUrl ?? null,
  });
}

export async function downloadAndLaunchDesktopUpdate(opts: {
  url: string;
  sha256?: string;
  fileName: string;
  isPortable: boolean;
}): Promise<DesktopDownloadResult> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<DesktopDownloadResult>('download_and_launch_windows_update', {
    url: opts.url,
    sha256: opts.sha256 ?? null,
    fileName: opts.fileName,
    isPortable: opts.isPortable,
  });
}

export async function listenDesktopUpdateProgress(
  callback: (event: DesktopUpdateProgress) => void,
): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  const { listen } = await import('@tauri-apps/api/event');
  const unlisten = await listen<DesktopUpdateProgress>('desktop-update-progress', (ev) => {
    callback(ev.payload);
  });
  return unlisten;
}

export async function getPendingDesktopDeepLinks(): Promise<string[]> {
  if (!isTauriDesktop()) return [];
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<string[]>('get_pending_deep_links');
  } catch {
    return [];
  }
}

export async function listenDesktopDeepLinks(
  callback: (url: string) => void,
): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  const { listen } = await import('@tauri-apps/api/event');
  const unlisten = await listen<string>('korbly-deep-link', (ev) => {
    if (typeof ev.payload === 'string' && ev.payload.trim()) {
      callback(ev.payload);
    }
  });
  return unlisten;
}
