import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/app';
import { pullSyncRoom, pushSyncRoom } from '../services/sync/cloudflareSync';
import { useShoppingStore } from '../store/useShoppingStore';

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error' | 'offline';

export function useAutoSync() {
  const syncConfig = useShoppingStore((s) => s.syncConfig);
  const lists = useShoppingStore((s) => s.lists);
  const applyRemoteLists = useShoppingStore((s) => s.applyRemoteLists);

  const [status, setStatus] = useState<SyncStatus>('off');
  const [lastError, setLastError] = useState<string | null>(null);

  const isConfigured = Boolean(
    syncConfig.enabled &&
      syncConfig.workerUrl.trim() &&
      syncConfig.roomCode.trim() &&
      syncConfig.token.trim(),
  );

  const suppressNextPushRef = useRef(false);
  const inFlightRef = useRef(false);
  const listsRef = useRef(lists);
  listsRef.current = lists;
  const configRef = useRef(syncConfig);
  configRef.current = syncConfig;

  const pullNow = useCallback(async () => {
    if (!isConfigured || inFlightRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return;
    }
    inFlightRef.current = true;
    setStatus('syncing');
    try {
      const cfg = configRef.current;
      const res = await pullSyncRoom(cfg, cfg.lastVersion);
      if (!res.unchanged && res.lists) {
        suppressNextPushRef.current = true;
        applyRemoteLists(res.lists, res.version);
      }
      setLastError(null);
      setStatus('idle');
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Sync-Fehler');
      setStatus('error');
    } finally {
      inFlightRef.current = false;
    }
  }, [isConfigured, applyRemoteLists]);

  const pushNow = useCallback(async () => {
    if (!isConfigured || inFlightRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return;
    }
    inFlightRef.current = true;
    setStatus('syncing');
    try {
      const res = await pushSyncRoom(configRef.current, listsRef.current);
      suppressNextPushRef.current = true;
      applyRemoteLists(res.lists, res.version);
      setLastError(null);
      setStatus('idle');
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Sync-Fehler');
      setStatus('error');
    } finally {
      inFlightRef.current = false;
    }
  }, [isConfigured, applyRemoteLists]);

  // Status reset wenn deaktiviert
  useEffect(() => {
    if (!isConfigured) {
      setStatus('off');
      setLastError(null);
    } else {
      setStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle');
    }
  }, [isConfigured]);

  // Debounced Push bei lokalen Änderungen
  const maxUpdatedAt = lists.reduce((m, l) => Math.max(m, l.updatedAt), 0);
  useEffect(() => {
    if (!isConfigured) return;
    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void pushNow();
    }, APP_CONFIG.syncDebounceMs);
    return () => window.clearTimeout(timer);
  }, [maxUpdatedAt, isConfigured, pushNow]);

  // Polling + Focus/Online Pull
  useEffect(() => {
    if (!isConfigured) return;
    void pullNow();

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullNow();
      }
    }, APP_CONFIG.syncPollIntervalMs);

    const onOnline = () => void pushNow();
    const onFocus = () => void pullNow();

    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onFocus);
    };
  }, [isConfigured, pullNow, pushNow]);

  return {
    status,
    lastError,
    isConfigured,
    pullNow,
    pushNow,
  };
}
