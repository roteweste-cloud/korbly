import { Capacitor, registerPlugin } from '@capacitor/core';

interface SystemBarsPluginInterface {
  setStyle(options: { style: 'light' | 'dark' }): Promise<void>;
}

const SystemBars = registerPlugin<SystemBarsPluginInterface>('SystemBars');

/**
 * Synchronisiert die System-Statusleiste (Android nativ + PWA theme-color)
 * mit dem aktiven Hell-/Dunkelmodus, sodass auf hellem Hintergrund dauerhaft
 * dunkle, gut lesbare System-Symbole (Uhrzeit, Empfang, Akku) angezeigt werden.
 */
export async function syncSystemBars(isDark: boolean): Promise<void> {
  if (typeof document !== 'undefined') {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) {
      meta.content = isDark ? '#0f172a' : '#ffffff';
    }
  }

  try {
    if (Capacitor.isNativePlatform()) {
      await SystemBars.setStyle({ style: isDark ? 'dark' : 'light' });
    }
  } catch {
    // Im Browser oder auf Plattformen ohne natives Plugin still ignorieren
  }
}
