import type { ShoppingList, SyncConfig } from '../../types/shopping';

export interface CreateRoomResult {
  code: string;
  token: string;
  version: number;
}

export interface PullRoomResult {
  unchanged: boolean;
  version: number;
  lists?: ShoppingList[];
}

export interface PushRoomResult {
  version: number;
  lists: ShoppingList[];
}

function cleanBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export async function createSyncRoom(
  workerUrl: string,
  initialLists: ShoppingList[],
): Promise<CreateRoomResult> {
  const base = cleanBaseUrl(workerUrl);
  const res = await fetch(`${base}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lists: initialLists }),
  });
  if (!res.ok) {
    throw new Error(`Raum konnte nicht erstellt werden (${res.status})`);
  }
  return (await res.json()) as CreateRoomResult;
}

export async function pullSyncRoom(
  config: SyncConfig,
  sinceVersion?: number,
): Promise<PullRoomResult> {
  const base = cleanBaseUrl(config.workerUrl);
  const code = encodeURIComponent(config.roomCode.trim().toUpperCase());
  const qs = sinceVersion !== undefined ? `?sinceVersion=${sinceVersion}` : '';
  const res = await fetch(`${base}/api/rooms/${code}${qs}`, {
    headers: {
      Authorization: `Bearer ${config.token}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Sync-Abruf fehlgeschlagen (${res.status})`);
  }
  return (await res.json()) as PullRoomResult;
}

export async function pushSyncRoom(
  config: SyncConfig,
  lists: ShoppingList[],
): Promise<PushRoomResult> {
  const base = cleanBaseUrl(config.workerUrl);
  const code = encodeURIComponent(config.roomCode.trim().toUpperCase());
  const res = await fetch(`${base}/api/rooms/${code}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.token}`,
    },
    body: JSON.stringify({ lists }),
  });
  if (!res.ok) {
    throw new Error(`Sync-Upload fehlgeschlagen (${res.status})`);
  }
  return (await res.json()) as PushRoomResult;
}
