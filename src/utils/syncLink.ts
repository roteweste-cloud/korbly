import { APP_CONFIG } from '../config/app';
import type { SyncConfig } from '../types/shopping';

export interface SyncInvite {
  roomCode: string;
  token: string;
  workerUrl: string;
}

export function buildRoomShareUrl(
  syncConfig: Pick<SyncConfig, 'roomCode' | 'token' | 'workerUrl'>,
  target: 'app' | 'web' = 'app',
): string {
  if (!syncConfig.roomCode || !syncConfig.token) return '';
  const worker = syncConfig.workerUrl.trim() || APP_CONFIG.defaultWorkerUrl;
  const params = new URLSearchParams({
    room: syncConfig.roomCode.trim().toUpperCase(),
    token: syncConfig.token.trim(),
    worker,
  });

  if (target === 'app') {
    return `${APP_CONFIG.appDeepLinkBase}?${params.toString()}`;
  }
  return `${APP_CONFIG.publicWebUrl}?${params.toString()}`;
}

export function parseSyncInvite(
  rawInput: string,
  fallbackWorkerUrl: string = APP_CONFIG.defaultWorkerUrl,
): SyncInvite | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // 1. URL-Format (korbly://sync?... oder https://roteweste-cloud.github.io/korbly/?...)
  if (trimmed.includes('://') || trimmed.includes('?')) {
    try {
      const normalized = trimmed.startsWith('?')
        ? `https://korbly.local/${trimmed}`
        : trimmed;
      const url = new URL(normalized);
      const room = url.searchParams.get('room')?.trim().toUpperCase() ?? '';
      const token = url.searchParams.get('token')?.trim() ?? '';
      const worker = url.searchParams.get('worker')?.trim() || fallbackWorkerUrl;

      if (room && token) {
        return { roomCode: room, token, workerUrl: worker };
      }
    } catch {
      // Fallback auf Token-Format prüfen
    }
  }

  // 2. Kompaktes Token-Format: <ROOMCODE>.<SECRET>
  const dotIdx = trimmed.indexOf('.');
  if (dotIdx >= 3) {
    const possibleCode = trimmed.slice(0, dotIdx).trim().toUpperCase();
    const secretPart = trimmed.slice(dotIdx + 1).trim();
    if (/^[A-Z0-9-]{4,12}$/.test(possibleCode) && secretPart.length >= 8) {
      return {
        roomCode: possibleCode,
        token: trimmed,
        workerUrl: fallbackWorkerUrl.trim() || APP_CONFIG.defaultWorkerUrl,
      };
    }
  }

  return null;
}
