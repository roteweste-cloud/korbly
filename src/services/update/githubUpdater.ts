import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface UpdateManifest {
  version: string;
  versionCode: number;
  minNativeVersionCode: number;
  apkName?: string;
  apkUrl?: string;
  apkSha256?: string;
  webBundleUrl?: string;
  webBundleSha256?: string;
  publishedAt?: string;
  releaseNotes?: string;
}

export interface InstalledAppVersion {
  versionName: string;
  versionCode: number;
  activeOtaVersion: string;
  effectiveVersion: string;
  canRequestPackageInstalls: boolean;
}

export interface UpdateProgressEvent {
  kind: 'web' | 'apk';
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

export type UpdateStrategy = 'up-to-date' | 'ota-web' | 'native-apk';

export interface KorblyUpdaterPluginInterface {
  getAppVersion(): Promise<InstalledAppVersion>;
  fetchManifest(opts: {
    url: string;
    fallbackApiUrl?: string;
  }): Promise<{ source: 'manifest' | 'github_api'; body: string }>;
  downloadAndApplyWebBundle(opts: {
    url: string;
    sha256?: string;
    version: string;
  }): Promise<{ applied: boolean; version: string }>;
  confirmBundleReady(): Promise<{ confirmed: boolean }>;
  downloadAndInstallApk(opts: {
    url: string;
    sha256?: string;
    fileName?: string;
  }): Promise<{ status: 'permission_required' | 'installer_launched'; filePath: string }>;
  openInstallPermissionSettings(): Promise<void>;
  installPendingApk(): Promise<{
    status: 'permission_required' | 'installer_launched' | 'no_pending_apk';
  }>;
  addListener(
    eventName: 'updateProgress',
    listenerFunc: (event: UpdateProgressEvent) => void,
  ): Promise<PluginListenerHandle>;
}

export const KorblyUpdater = registerPlugin<KorblyUpdaterPluginInterface>('KorblyUpdater');

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

interface ParsedSemVer {
  major: number;
  minor: number;
  patch: number;
  prerelease: string;
}

function parseSemVer(raw: string): ParsedSemVer {
  const cleaned = raw.trim().replace(/^v/i, '');
  const [core, prerelease = ''] = cleaned.split('-', 2);
  const parts = core.split('.').map((p) => {
    const n = Number.parseInt(p, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  return {
    major: parts[0] ?? 0,
    minor: parts[1] ?? 0,
    patch: parts[2] ?? 0,
    prerelease,
  };
}

export function compareSemVer(a: string, b: string): number {
  const pa = parseSemVer(a);
  const pb = parseSemVer(b);
  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;

  if (!pa.prerelease && pb.prerelease) return 1;
  if (pa.prerelease && !pb.prerelease) return -1;
  if (pa.prerelease === pb.prerelease) return 0;
  return pa.prerelease > pb.prerelease ? 1 : -1;
}

export function isNewerVersion(latest: string, current: string): boolean {
  if (!latest.trim() || !current.trim()) return false;
  return compareSemVer(latest, current) > 0;
}

export function parseUpdateManifest(rawJson: string): UpdateManifest | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<UpdateManifest>;
    if (typeof parsed.version !== 'string' || !parsed.version.trim()) {
      return null;
    }
    return {
      version: parsed.version.trim().replace(/^v/i, ''),
      versionCode: typeof parsed.versionCode === 'number' ? parsed.versionCode : 0,
      minNativeVersionCode:
        typeof parsed.minNativeVersionCode === 'number' ? parsed.minNativeVersionCode : 999999,
      apkName: typeof parsed.apkName === 'string' ? parsed.apkName : undefined,
      apkUrl: typeof parsed.apkUrl === 'string' ? parsed.apkUrl : undefined,
      apkSha256: typeof parsed.apkSha256 === 'string' ? parsed.apkSha256 : undefined,
      webBundleUrl: typeof parsed.webBundleUrl === 'string' ? parsed.webBundleUrl : undefined,
      webBundleSha256:
        typeof parsed.webBundleSha256 === 'string' ? parsed.webBundleSha256 : undefined,
      publishedAt: typeof parsed.publishedAt === 'string' ? parsed.publishedAt : undefined,
      releaseNotes: typeof parsed.releaseNotes === 'string' ? parsed.releaseNotes : undefined,
    };
  } catch {
    return null;
  }
}

interface GithubReleaseAsset {
  name?: string;
  browser_download_url?: string;
  digest?: string;
}

interface GithubLatestRelease {
  tag_name?: string;
  body?: string;
  published_at?: string;
  assets?: GithubReleaseAsset[];
}

function extractSha256Digest(digest?: string): string | undefined {
  if (!digest) return undefined;
  const trimmed = digest.trim();
  if (trimmed.startsWith('sha256:')) {
    return trimmed.slice(7);
  }
  return /^[a-f0-9]{64}$/i.test(trimmed) ? trimmed : undefined;
}

export function parseGithubReleaseToManifest(rawJson: string): UpdateManifest | null {
  try {
    const rel = JSON.parse(rawJson) as GithubLatestRelease;
    const version = (rel.tag_name ?? '').trim().replace(/^v/i, '');
    if (!version) return null;

    const assets = Array.isArray(rel.assets) ? rel.assets : [];
    const apkAsset = assets.find((a) => a.name?.toLowerCase().endsWith('.apk'));
    const webAsset = assets.find(
      (a) =>
        a.name?.toLowerCase().includes('korbly-web') && a.name?.toLowerCase().endsWith('.zip'),
    );

    return {
      version,
      versionCode: 0,
      minNativeVersionCode: 999999,
      apkName: apkAsset?.name,
      apkUrl: apkAsset?.browser_download_url,
      apkSha256: extractSha256Digest(apkAsset?.digest),
      webBundleUrl: webAsset?.browser_download_url,
      webBundleSha256: extractSha256Digest(webAsset?.digest),
      publishedAt: rel.published_at,
      releaseNotes: rel.body,
    };
  } catch {
    return null;
  }
}

export function decideUpdateStrategy(
  manifest: UpdateManifest,
  installed: { effectiveVersion: string; apkVersionCode: number },
): UpdateStrategy {
  if (!isNewerVersion(manifest.version, installed.effectiveVersion)) {
    return 'up-to-date';
  }
  if (
    manifest.webBundleUrl &&
    manifest.minNativeVersionCode > 0 &&
    installed.apkVersionCode >= manifest.minNativeVersionCode
  ) {
    return 'ota-web';
  }
  if (manifest.apkUrl) {
    return 'native-apk';
  }
  return 'up-to-date';
}
