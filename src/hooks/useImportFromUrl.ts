import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/app';
import {
  getPendingDesktopDeepLinks,
  isTauriDesktop,
  listenDesktopDeepLinks,
} from '../services/desktop/tauriBridge';
import { useShoppingStore } from '../store/useShoppingStore';
import type { ParsedItem } from '../types/shopping';
import { decodeImportPayload } from '../utils/importCodec';
import { parseSyncInvite, type SyncInvite } from '../utils/syncLink';
import type { JoinRoomResult } from './useAutoSync';

export function useImportFromUrl(joinRoom: (invite: SyncInvite) => Promise<JoinRoomResult>) {
  const customIcons = useShoppingStore((s) => s.customIcons);
  const customCategories = useShoppingStore((s) => s.customCategories);
  const customPantryStaples = useShoppingStore((s) => s.customPantryStaples);
  const defaultWorkerUrl = useShoppingStore(
    (s) => s.syncConfig.workerUrl || APP_CONFIG.defaultWorkerUrl,
  );
  const hasHydrated = useShoppingStore((s) => s.hasHydrated);

  const [pendingImportItems, setPendingImportItems] = useState<ParsedItem[] | null>(null);
  const [joinedRoomMsg, setJoinedRoomMsg] = useState<string | null>(null);

  const initialUrlProcessedRef = useRef(false);
  const initialSearchRef = useRef(
    typeof window !== 'undefined' ? window.location.search : '',
  );
  const joinRoomRef = useRef(joinRoom);
  joinRoomRef.current = joinRoom;

  const processIncomingUrl = useCallback(
    async (rawUrl: string) => {
      if (!rawUrl) return false;
      try {
        const parsedUrl = rawUrl.startsWith('?')
          ? new URL(`https://korbly.local/${rawUrl}`)
          : new URL(rawUrl);
        const params = parsedUrl.searchParams;

        const importParam =
          params.get('import') ||
          params.get('items') ||
          params.get('share_text') ||
          params.get('text');

        const invite = parseSyncInvite(rawUrl, defaultWorkerUrl);
        let handled = false;

        if (invite) {
          handled = true;
          const res = await joinRoomRef.current(invite);
          if (res.ok) {
            setJoinedRoomMsg(
              `Mit Sync-Raum ${invite.roomCode} verbunden (${res.itemCount ?? 0} offene Artikel geladen)!`,
            );
          } else {
            setJoinedRoomMsg(`Sync-Fehler (${invite.roomCode}): ${res.error ?? 'Unbekannt'}`);
          }
        }

        if (importParam) {
          handled = true;
          const decoded = decodeImportPayload(importParam, {
            customIcons,
            customCategories,
            customPantryStaples,
          });
          if (decoded.length > 0) {
            setPendingImportItems(decoded);
          }
        }

        return handled;
      } catch {
        return false;
      }
    },
    [customIcons, customCategories, customPantryStaples, defaultWorkerUrl],
  );

  // 1. Browser URL-Parameter erst NACH IndexedDB-Hydration verarbeiten,
  //    damit gespeicherte Daten den neuen Sync-Raum nicht überschreiben!
  useEffect(() => {
    if (!hasHydrated || initialUrlProcessedRef.current || typeof window === 'undefined') {
      return;
    }
    initialUrlProcessedRef.current = true;
    const search = initialSearchRef.current;
    if (!search) return;

    void processIncomingUrl(`${window.location.origin}${window.location.pathname}${search}`).then(
      (handled) => {
        if (handled) {
          const cleanUrl = `${window.location.pathname}${window.location.hash}`;
          window.history.replaceState({}, '', cleanUrl);
        }
      },
    );
  }, [hasHydrated, processIncomingUrl]);

  // 2. Capacitor Native Deep-Links (korbly://sync?... & https://.../korbly/?...)
  useEffect(() => {
    if (!hasHydrated) return;
    let isNative = false;
    try {
      isNative = Capacitor.isNativePlatform();
    } catch {
      isNative = false;
    }
    if (!isNative) return;

    let removeListener: (() => Promise<void>) | undefined;
    let cancelled = false;

    void import('@capacitor/app')
      .then(async ({ App }) => {
        if (cancelled) return;
        const launch = await App.getLaunchUrl().catch(() => null);
        if (launch?.url && !cancelled) {
          await processIncomingUrl(launch.url);
        }
        const handle = await App.addListener('appUrlOpen', ({ url }) => {
          if (url) {
            void processIncomingUrl(url);
          }
        });
        removeListener = () => handle.remove();
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (removeListener) {
        void removeListener().catch(() => {});
      }
    };
  }, [hasHydrated, processIncomingUrl]);

  // 3. Tauri Windows Desktop Deep-Links (korbly://sync?...)
  useEffect(() => {
    if (!hasHydrated || !isTauriDesktop()) return;

    let cancelled = false;
    let unlisten: (() => void) | undefined;

    void getPendingDesktopDeepLinks()
      .then(async (urls) => {
        if (cancelled) return;
        for (const url of urls) {
          await processIncomingUrl(url);
        }
      })
      .catch(() => {});

    void listenDesktopDeepLinks((url) => {
      if (!cancelled) {
        void processIncomingUrl(url);
      }
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (unlisten) unlisten();
    };
  }, [hasHydrated, processIncomingUrl]);

  return {
    pendingImportItems,
    clearPendingImport: () => setPendingImportItems(null),
    joinedRoomMsg,
    clearJoinedRoom: () => setJoinedRoomMsg(null),
  };
}
