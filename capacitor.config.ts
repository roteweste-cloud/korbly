import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'de.korbly.app',
  appName: 'Korbly',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
