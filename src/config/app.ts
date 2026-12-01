export const APP_CONFIG = {
  name: 'Korbly',
  version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.0.0',
  tagline: 'Schnell planen, visuell einkaufen',
  defaultListName: 'Supermarkt',
  defaultListIcon: '🛒',
  defaultWorkerUrl: 'https://korbly-sync.roteweste.workers.dev',
  publicWebUrl: 'https://roteweste-cloud.github.io/korbly/',
  appDeepLinkBase: 'korbly://sync',
  githubRepo: 'roteweste-cloud/korbly',
  updateManifestUrl:
    'https://github.com/roteweste-cloud/korbly/releases/latest/download/update-manifest.json',
  githubLatestReleaseApiUrl:
    'https://api.github.com/repos/roteweste-cloud/korbly/releases/latest',
  updateCheckIntervalMs: 15 * 60 * 1000,
  undoDurationMs: 4200,
  syncPollIntervalMs: 5000,
  syncDebounceMs: 600,
} as const;
