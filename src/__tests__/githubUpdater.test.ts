import { describe, expect, it } from 'vitest';
import {
  compareSemVer,
  decideDesktopUpdateStrategy,
  decideUpdateStrategy,
  isNewerVersion,
  parseGithubReleaseToManifest,
  parseUpdateManifest,
} from '../services/update/githubUpdater';

describe('githubUpdater — SemVer & Update-Strategie', () => {
  it('vergleicht SemVer-Versionen inklusive v-Präfix korrekt', () => {
    expect(compareSemVer('2.0.0', '1.2.0')).toBe(1);
    expect(compareSemVer('v2.1.0', '2.0.9')).toBe(1);
    expect(compareSemVer('2.0.0', '2.0.0')).toBe(0);
    expect(compareSemVer('2.0.0-beta.1', '2.0.0')).toBe(-1);
    expect(isNewerVersion('v2.0.1', '2.0.0')).toBe(true);
    expect(isNewerVersion('2.0.0', '2.0.0')).toBe(false);
  });

  it('wählt OTA-Web-Bundle wenn minNativeVersionCode erfüllt ist, sonst native APK', () => {
    const manifest = parseUpdateManifest(
      JSON.stringify({
        version: '2.1.0',
        versionCode: 4,
        minNativeVersionCode: 4,
        apkUrl: 'https://example.com/Korbly-v2.1.0.apk',
        webBundleUrl: 'https://example.com/korbly-web-v2.1.0.zip',
      }),
    )!;

    expect(
      decideUpdateStrategy(manifest, { effectiveVersion: '2.0.0', apkVersionCode: 4 }),
    ).toBe('ota-web');

    expect(
      decideUpdateStrategy(manifest, { effectiveVersion: '1.2.0', apkVersionCode: 3 }),
    ).toBe('native-apk');

    expect(
      decideUpdateStrategy(manifest, { effectiveVersion: '2.1.0', apkVersionCode: 4 }),
    ).toBe('up-to-date');
  });

  it('parst GitHub-Releases-API-Antwort als Fallback-Manifest', () => {
    const fallback = parseGithubReleaseToManifest(
      JSON.stringify({
        tag_name: 'v2.0.0',
        body: 'Major Release',
        assets: [
          {
            name: 'Korbly-v2.0.0.apk',
            browser_download_url: 'https://github.com/roteweste-cloud/korbly/releases/download/v2.0.0/Korbly-v2.0.0.apk',
            digest: 'sha256:abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
          },
          {
            name: 'korbly-web-v2.0.0.zip',
            browser_download_url: 'https://github.com/roteweste-cloud/korbly/releases/download/v2.0.0/korbly-web-v2.0.0.zip',
          },
        ],
      }),
    );

    expect(fallback).not.toBeNull();
    expect(fallback?.version).toBe('2.0.0');
    expect(fallback?.apkSha256).toBe(
      'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
    );
    expect(fallback?.webBundleUrl).toContain('korbly-web-v2.0.0.zip');
  });

  it('parst Windows-x64-Assets (Installer & Portable) und wählt die richtige Desktop-Strategie', () => {
    const manifest = parseUpdateManifest(
      JSON.stringify({
        version: '2.4.0',
        versionCode: 4,
        minNativeVersionCode: 4,
        windowsX64InstallerName: 'Korbly-v2.4.0-x64-setup.exe',
        windowsX64InstallerUrl: 'https://example.com/Korbly-v2.4.0-x64-setup.exe',
        windowsX64InstallerSha256: '1111111111111111111111111111111111111111111111111111111111111111',
        windowsX64PortableName: 'Korbly-v2.4.0-x64-portable.exe',
        windowsX64PortableUrl: 'https://example.com/Korbly-v2.4.0-x64-portable.exe',
        windowsX64PortableSha256: '2222222222222222222222222222222222222222222222222222222222222222',
      }),
    )!;

    expect(manifest.windowsX64InstallerUrl).toContain('x64-setup.exe');
    expect(manifest.windowsX64PortableUrl).toContain('x64-portable.exe');

    expect(
      decideDesktopUpdateStrategy(manifest, { currentVersion: '2.3.0', isPortable: false }),
    ).toBe('windows-installer');

    expect(
      decideDesktopUpdateStrategy(manifest, { currentVersion: '2.3.0', isPortable: true }),
    ).toBe('windows-portable');

    expect(
      decideDesktopUpdateStrategy(manifest, { currentVersion: '2.4.0', isPortable: false }),
    ).toBe('up-to-date');
  });

  it('erkennt Windows-.exe-Assets auch im GitHub-API-Fallback', () => {
    const fallback = parseGithubReleaseToManifest(
      JSON.stringify({
        tag_name: 'v2.4.0',
        assets: [
          {
            name: 'Korbly-v2.4.0-x64-setup.exe',
            browser_download_url: 'https://github.com/roteweste-cloud/korbly/releases/download/v2.4.0/Korbly-v2.4.0-x64-setup.exe',
            digest: 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          },
          {
            name: 'Korbly-v2.4.0-x64-portable.exe',
            browser_download_url: 'https://github.com/roteweste-cloud/korbly/releases/download/v2.4.0/Korbly-v2.4.0-x64-portable.exe',
            digest: 'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
          },
        ],
      }),
    );

    expect(fallback?.windowsX64InstallerName).toBe('Korbly-v2.4.0-x64-setup.exe');
    expect(fallback?.windowsX64InstallerSha256).toBe(
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    );
    expect(fallback?.windowsX64PortableName).toBe('Korbly-v2.4.0-x64-portable.exe');
    expect(fallback?.windowsX64PortableSha256).toBe(
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    );
  });
});
