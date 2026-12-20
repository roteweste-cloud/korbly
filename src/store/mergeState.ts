import type { Category, RecentItem, ShoppingItem, ShoppingList } from '../types/shopping';
import { consolidateDuplicateOpenItems } from '../utils/quantityMerge';
import { appendPurchaseTimestamp, computeAvgIntervalDays } from '../utils/restockPredictor';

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
      const newer = r.lastUsedAt > existing.lastUsedAt ? r : existing;
      let mergedTimestamps: number[] = [];
      for (const ts of [...(existing.purchaseTimestamps ?? []), ...(r.purchaseTimestamps ?? [])]) {
        mergedTimestamps = appendPurchaseTimestamp(mergedTimestamps, ts);
      }
      const avgIntervalDays = computeAvgIntervalDays(mergedTimestamps);
      const snoozedUntil = Math.max(existing.snoozedUntil ?? 0, r.snoozedUntil ?? 0) || undefined;
      const maxStretch = Math.max(
        existing.intervalStretchFactor ?? 1,
        r.intervalStretchFactor ?? 1,
      );
      const mergedMonthCounts: Record<number, number> = {};
      for (const src of [existing.purchaseMonthCounts, r.purchaseMonthCounts]) {
        if (!src) continue;
        for (const [mStr, count] of Object.entries(src)) {
          const m = Number(mStr);
          if (Number.isInteger(m) && m >= 0 && m <= 11 && count > 0) {
            mergedMonthCounts[m] = Math.max(mergedMonthCounts[m] ?? 0, count);
          }
        }
      }

      map.set(key, {
        ...existing,
        ...newer,
        useCount: Math.max(existing.useCount, r.useCount),
        typicalQuantity: newer.typicalQuantity ?? existing.typicalQuantity ?? r.typicalQuantity,
        purchaseTimestamps: mergedTimestamps.length > 0 ? mergedTimestamps : undefined,
        purchaseMonthCounts:
          Object.keys(mergedMonthCounts).length > 0 ? mergedMonthCounts : undefined,
        avgIntervalDays: avgIntervalDays ?? newer.avgIntervalDays,
        snoozedUntil,
        intervalStretchFactor: maxStretch > 1 ? maxStretch : undefined,
      });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
    .slice(0, 80);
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

    const mergedItems: ShoppingItem[] = consolidateDuplicateOpenItems(
      mergeByUpdatedAt(local.items, remote.items),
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
