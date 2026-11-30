import { useEffect, useState } from 'react';
import { useShoppingStore } from '../store/useShoppingStore';
import type { ParsedItem } from '../types/shopping';
import { decodeImportPayload } from '../utils/importCodec';

export function useImportFromUrl() {
  const customIcons = useShoppingStore((s) => s.customIcons);
  const setSyncConfig = useShoppingStore((s) => s.setSyncConfig);

  const [pendingImportItems, setPendingImportItems] = useState<ParsedItem[] | null>(null);
  const [joinedRoomCode, setJoinedRoomCode] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);

    const importParam =
      params.get('import') ||
      params.get('items') ||
      params.get('share_text') ||
      params.get('text');

    const roomParam = params.get('room');
    const tokenParam = params.get('token');
    const workerParam = params.get('worker');

    let touchedUrl = false;

    if (roomParam && tokenParam) {
      setSyncConfig({
        enabled: true,
        roomCode: roomParam.toUpperCase(),
        token: tokenParam,
        ...(workerParam ? { workerUrl: workerParam } : {}),
      });
      setJoinedRoomCode(roomParam.toUpperCase());
      touchedUrl = true;
    }

    if (importParam) {
      const decoded = decodeImportPayload(importParam, customIcons);
      if (decoded.length > 0) {
        setPendingImportItems(decoded);
      }
      touchedUrl = true;
    }

    if (touchedUrl) {
      const cleanUrl = `${window.location.pathname}${window.location.hash}`;
      window.history.replaceState({}, '', cleanUrl);
    }
  }, [customIcons, setSyncConfig]);

  return {
    pendingImportItems,
    clearPendingImport: () => setPendingImportItems(null),
    joinedRoomCode,
    clearJoinedRoom: () => setJoinedRoomCode(null),
  };
}
