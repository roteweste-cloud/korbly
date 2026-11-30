import type { Category, RecentItem, ShoppingItem, ShoppingList } from '../types/shopping';

function mergeByUpdatedAt<T extends { id: string; updatedAt: number }>(
  localArr: T[],
  remoteArr: T[],
): T[] {
  const map = new Map<string, T>();
  for (const item of localArr) {
    map.set(item.id, item);
  }
  for (const remoteItem of remoteArr) {
    const existing = map.get(remoteItem.id);
    if (!existing || remoteItem.updatedAt > existing.updatedAt) {
      map.set(remoteItem.id, remoteItem);
    }
  }
  return Array.from(map.values());
}

function mergeRecentItems(localRecent: RecentItem[], remoteRecent: RecentItem[]): RecentItem[] {
  const map = new Map<string, RecentItem>();
  for (const r of [...localRecent, ...remoteRecent]) {
    const key = r.name.toLowerCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, r);
    } else {
      map.set(key, {
        ...existing,
        ...(r.lastUsedAt > existing.lastUsedAt ? r : existing),
        useCount: Math.max(existing.useCount, r.useCount),
      });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
    .slice(0, 60);
}

/**
 * Deterministischer Merge auf Listen-, Kategorie- und Artikelebene.
 * Gleichzeitiges Abhaken verschiedener Artikel auf zwei Geräten bleibt immer erhalten.
 */
export function mergeRoomLists(
  localLists: ShoppingList[],
  remoteLists: ShoppingList[],
): ShoppingList[] {
  const listMap = new Map<string, { local?: ShoppingList; remote?: ShoppingList }>();

  for (const l of localLists) {
    listMap.set(l.id, { local: l });
  }
  for (const r of remoteLists) {
    const entry = listMap.get(r.id) ?? {};
    entry.remote = r;
    listMap.set(r.id, entry);
  }

  const merged: ShoppingList[] = [];

  for (const { local, remote } of listMap.values()) {
    if (local && !remote) {
      merged.push(local);
      continue;
    }
    if (!local && remote) {
      merged.push(remote);
      continue;
    }
    if (!local || !remote) continue;

    const latestMeta = remote.updatedAt > local.updatedAt ? remote : local;

    const mergedCategories: Category[] = mergeByUpdatedAt(
      local.categories,
      remote.categories,
    ).sort((a, b) => a.order - b.order);

    const mergedItems: ShoppingItem[] = mergeByUpdatedAt(
      local.items,
      remote.items,
    ).sort((a, b) => a.order - b.order);

    merged.push({
      id: local.id,
      name: latestMeta.name,
      icon: latestMeta.icon,
      updatedAt: Math.max(local.updatedAt, remote.updatedAt),
      deletedAt: latestMeta.deletedAt,
      categories: mergedCategories,
      items: mergedItems,
      recentItems: mergeRecentItems(local.recentItems, remote.recentItems),
    });
  }

  return merged;
}
