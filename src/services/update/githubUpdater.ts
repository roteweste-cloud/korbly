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
  windowsX64InstallerName?: string;
  windowsX64InstallerUrl?: string;
  windowsX64InstallerSha256?: string;
  windowsX64PortableName?: string;
  windowsX64PortableUrl?: string;
  windowsX64PortableSha256?: string;
  windowsArm64InstallerName?: string;
  windowsArm64InstallerUrl?: string;
  windowsArm64InstallerSha256?: string;
  windowsArm64PortableName?: string;
  windowsArm64PortableUrl?: string;
  windowsArm64PortableSha256?: string;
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

export type UpdateStrategy =
  | 'up-to-date'
  | 'ota-web'
  | 'native-apk'
  | 'windows-installer'
  | 'windows-portable';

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
      windowsX64InstallerName:
        typeof parsed.windowsX64InstallerName === 'string'
          ? parsed.windowsX64InstallerName
          : undefined,
      windowsX64InstallerUrl:
        typeof parsed.windowsX64InstallerUrl === 'string'
          ? parsed.windowsX64InstallerUrl
          : undefined,
      windowsX64InstallerSha256:
        typeof parsed.windowsX64InstallerSha256 === 'string'
          ? parsed.windowsX64InstallerSha256
          : undefined,
      windowsX64PortableName:
        typeof parsed.windowsX64PortableName === 'string'
          ? parsed.windowsX64PortableName
          : undefined,
      windowsX64PortableUrl:
        typeof parsed.windowsX64PortableUrl === 'string' ? parsed.windowsX64PortableUrl : undefined,
      windowsX64PortableSha256:
        typeof parsed.windowsX64PortableSha256 === 'string'
          ? parsed.windowsX64PortableSha256
          : undefined,
      windowsArm64InstallerName:
        typeof parsed.windowsArm64InstallerName === 'string'
          ? parsed.windowsArm64InstallerName
          : undefined,
      windowsArm64InstallerUrl:
        typeof parsed.windowsArm64InstallerUrl === 'string'
          ? parsed.windowsArm64InstallerUrl
          : undefined,
      windowsArm64InstallerSha256:
        typeof parsed.windowsArm64InstallerSha256 === 'string'
          ? parsed.windowsArm64InstallerSha256
          : undefined,
      windowsArm64PortableName:
        typeof parsed.windowsArm64PortableName === 'string'
          ? parsed.windowsArm64PortableName
          : undefined,
      windowsArm64PortableUrl:
        typeof parsed.windowsArm64PortableUrl === 'string'
          ? parsed.windowsArm64PortableUrl
          : undefined,
      windowsArm64PortableSha256:
        typeof parsed.windowsArm64PortableSha256 === 'string'
          ? parsed.windowsArm64PortableSha256
          : undefined,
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
    const winInstallerAsset = assets.find((a) => {
      const n = a.name?.toLowerCase() ?? '';
      return n.endsWith('.exe') && !n.includes('arm64') && (n.includes('setup') || n.includes('installer'));
    });
    const winPortableAsset = assets.find((a) => {
      const n = a.name?.toLowerCase() ?? '';
      return n.endsWith('.exe') && !n.includes('arm64') && n.includes('portable');
    });
    const winArm64InstallerAsset = assets.find((a) => {
      const n = a.name?.toLowerCase() ?? '';
      return n.endsWith('.exe') && n.includes('arm64') && (n.includes('setup') || n.includes('installer'));
    });
    const winArm64PortableAsset = assets.find((a) => {
      const n = a.name?.toLowerCase() ?? '';
      return n.endsWith('.exe') && n.includes('arm64') && n.includes('portable');
    });

    return {
      version,
      versionCode: 0,
      minNativeVersionCode: 999999,
      apkName: apkAsset?.name,
      apkUrl: apkAsset?.browser_download_url,
      apkSha256: extractSha256Digest(apkAsset?.digest),
      webBundleUrl: webAsset?.browser_download_url,
      webBundleSha256: extractSha256Digest(webAsset?.digest),
      windowsX64InstallerName: winInstallerAsset?.name,
      windowsX64InstallerUrl: winInstallerAsset?.browser_download_url,
      windowsX64InstallerSha256: extractSha256Digest(winInstallerAsset?.digest),
      windowsX64PortableName: winPortableAsset?.name,
      windowsX64PortableUrl: winPortableAsset?.browser_download_url,
      windowsX64PortableSha256: extractSha256Digest(winPortableAsset?.digest),
      windowsArm64InstallerName: winArm64InstallerAsset?.name,
      windowsArm64InstallerUrl: winArm64InstallerAsset?.browser_download_url,
      windowsArm64InstallerSha256: extractSha256Digest(winArm64InstallerAsset?.digest),
      windowsArm64PortableName: winArm64PortableAsset?.name,
      windowsArm64PortableUrl: winArm64PortableAsset?.browser_download_url,
      windowsArm64PortableSha256: extractSha256Digest(winArm64PortableAsset?.digest),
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

export function resolveDesktopUpdateAsset(
  manifest: UpdateManifest,
  opts: { isPortable: boolean; arch?: string },
): { url: string; sha256?: string; fileName: string; strategy: 'windows-installer' | 'windows-portable' } | null {
  const isArm64 = opts.arch === 'aarch64' || opts.arch === 'arm64';
  const installerUrl = isArm64
    ? manifest.windowsArm64InstallerUrl ?? manifest.windowsX64InstallerUrl
    : manifest.windowsX64InstallerUrl;
  const installerSha = isArm64 && manifest.windowsArm64InstallerUrl
    ? manifest.windowsArm64InstallerSha256
    : manifest.windowsX64InstallerSha256;
  const installerName =
    (isArm64 && manifest.windowsArm64InstallerUrl
      ? manifest.windowsArm64InstallerName
      : manifest.windowsX64InstallerName) ??
    `Korbly-v${manifest.version}-${isArm64 ? 'arm64' : 'x64'}-setup.exe`;

  const portableUrl = isArm64
    ? manifest.windowsArm64PortableUrl ?? manifest.windowsX64PortableUrl
    : manifest.windowsX64PortableUrl;
  const portableSha = isArm64 && manifest.windowsArm64PortableUrl
    ? manifest.windowsArm64PortableSha256
    : manifest.windowsX64PortableSha256;
  const portableName =
    (isArm64 && manifest.windowsArm64PortableUrl
      ? manifest.windowsArm64PortableName
      : manifest.windowsX64PortableName) ??
    `Korbly-v${manifest.version}-${isArm64 ? 'arm64' : 'x64'}-portable.exe`;

  if (opts.isPortable) {
    if (portableUrl) {
      return { url: portableUrl, sha256: portableSha, fileName: portableName, strategy: 'windows-portable' };
    }
    if (installerUrl) {
      return { url: installerUrl, sha256: installerSha, fileName: installerName, strategy: 'windows-installer' };
    }
    return null;
  }
  if (installerUrl) {
    return { url: installerUrl, sha256: installerSha, fileName: installerName, strategy: 'windows-installer' };
  }
  if (portableUrl) {
    return { url: portableUrl, sha256: portableSha, fileName: portableName, strategy: 'windows-portable' };
  }
  return null;
}

export function decideDesktopUpdateStrategy(
  manifest: UpdateManifest,
  installed: { currentVersion: string; isPortable: boolean; arch?: string },
): UpdateStrategy {
  if (!isNewerVersion(manifest.version, installed.currentVersion)) {
    return 'up-to-date';
  }
  const asset = resolveDesktopUpdateAsset(manifest, {
    isPortable: installed.isPortable,
    arch: installed.arch,
  });
  return asset?.strategy ?? 'up-to-date';
}
