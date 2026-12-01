export const APP_CONFIG = {
  name: 'Korbly',
  tagline: 'Schnell planen, visuell einkaufen',
  defaultListName: 'Supermarkt',
  defaultListIcon: '🛒',
  defaultWorkerUrl: 'https://korbly-sync.roteweste.workers.dev',
  publicWebUrl: 'https://roteweste-cloud.github.io/korbly/',
  appDeepLinkBase: 'korbly://sync',
  undoDurationMs: 4200,
  syncPollIntervalMs: 5000,
  syncDebounceMs: 600,
} as const;
