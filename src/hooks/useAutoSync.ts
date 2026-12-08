import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/app';
import { pullSyncRoom, pushSyncRoom } from '../services/sync/cloudflareSync';
import { useShoppingStore } from '../store/useShoppingStore';
import type { SyncInvite } from '../utils/syncLink';

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error' | 'offline';

export interface JoinRoomResult {
  ok: boolean;
  listCount?: number;
  itemCount?: number;
  error?: string;
}

export function useAutoSync() {
  const syncConfig = useShoppingStore((s) => s.syncConfig);
  const lists = useShoppingStore((s) => s.lists);
  const hasHydrated = useShoppingStore((s) => s.hasHydrated);
  const applyRemoteLists = useShoppingStore((s) => s.applyRemoteLists);
  const replaceWithRemoteLists = useShoppingStore((s) => s.replaceWithRemoteLists);
  const setSyncConfig = useShoppingStore((s) => s.setSyncConfig);

  const [status, setStatus] = useState<SyncStatus>('off');
  const [lastError, setLastError] = useState<string | null>(null);

  const isConfigured = Boolean(
    hasHydrated &&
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
    const cfg = configRef.current;
    if (!cfg.enabled || !cfg.workerUrl.trim() || !cfg.roomCode.trim() || !cfg.token.trim()) {
      return;
    }
    if (inFlightRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return;
    }
    inFlightRef.current = true;
    setStatus('syncing');
    try {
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
  }, [applyRemoteLists]);

  const pushNow = useCallback(async () => {
    const cfg = configRef.current;
    if (!cfg.enabled || !cfg.workerUrl.trim() || !cfg.roomCode.trim() || !cfg.token.trim()) {
      return;
    }
    if (inFlightRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return;
    }
    inFlightRef.current = true;
    setStatus('syncing');
    try {
      const res = await pushSyncRoom(cfg, listsRef.current);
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
  }, [applyRemoteLists]);

  const joinRoom = useCallback(
    async (invite: SyncInvite): Promise<JoinRoomResult> => {
      const workerUrl = invite.workerUrl.trim() || APP_CONFIG.defaultWorkerUrl;
      const roomCode = invite.roomCode.trim().toUpperCase();
      const token = invite.token.trim();

      if (!roomCode || !token) {
        return { ok: false, error: 'Raum-Code oder Token fehlt.' };
      }

      setStatus('syncing');
      try {
        const res = await pullSyncRoom(
          { enabled: true, workerUrl, roomCode, token },
          undefined,
        );
        const remoteLists = res.lists ?? [];
        suppressNextPushRef.current = true;
        setSyncConfig({
          enabled: true,
          workerUrl,
          roomCode,
          token,
          lastVersion: res.version,
          lastSyncedAt: Date.now(),
        });
        replaceWithRemoteLists(remoteLists, res.version);

        // Falls auf dem Remote-Raum noch nichts lag und wir lokal echte Artikel haben, direkt hochladen
        if (remoteLists.length === 0 && listsRef.current.length > 0) {
          void pushSyncRoom({ enabled: true, workerUrl, roomCode, token }, listsRef.current).catch(
            () => {},
          );
        }

        const activeRemote = remoteLists.filter((l) => !l.deletedAt);
        const itemCount = activeRemote.reduce(
          (sum, l) => sum + l.items.filter((i) => !i.deletedAt && !i.checked).length,
          0,
        );
        setLastError(null);
        setStatus('idle');
        return { ok: true, listCount: activeRemote.length, itemCount };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Verbindung fehlgeschlagen';
        setLastError(msg);
        setStatus('error');
        return { ok: false, error: msg };
      }
    },
    [replaceWithRemoteLists, setSyncConfig],
  );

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
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void pullNow();
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isConfigured, pullNow, pushNow]);

  return {
    status,
    lastError,
    isConfigured,
    pullNow,
    pushNow,
    joinRoom,
  };
}
