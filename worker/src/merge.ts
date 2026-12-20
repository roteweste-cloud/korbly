import { consolidateDuplicateOpenItems } from '../../src/utils/quantityMerge';
import type { Category, ShoppingItem, ShoppingList } from './types';

function mergeByUpdatedAt<T extends { id: string; updatedAt: number }>(
  localArr: T[],
  remoteArr: T[],
): T[] {
  const map = new Map<string, T>();
  for (const item of localArr) map.set(item.id, item);
  for (const remoteItem of remoteArr) {
    const existing = map.get(remoteItem.id);
    if (!existing || remoteItem.updatedAt > existing.updatedAt) {
      map.set(remoteItem.id, remoteItem);
    }
  }
  return Array.from(map.values());
}

export function mergeRoomLists(
  existingLists: ShoppingList[],
  incomingLists: ShoppingList[],
): ShoppingList[] {
  const map = new Map<string, { a?: ShoppingList; b?: ShoppingList }>();
  for (const l of existingLists) map.set(l.id, { a: l });
  for (const l of incomingLists) {
    const entry = map.get(l.id) ?? {};
    entry.b = l;
    map.set(l.id, entry);
  }

  const out: ShoppingList[] = [];
  for (const { a, b } of map.values()) {
    if (a && !b) {
      out.push(a);
      continue;
    }
    if (!a && b) {
      out.push(b);
      continue;
    }
    if (!a || !b) continue;

    const latest = b.updatedAt > a.updatedAt ? b : a;
    const categories: Category[] = mergeByUpdatedAt(a.categories, b.categories).sort(
      (x, y) => x.order - y.order,
    );
    const items: ShoppingItem[] = consolidateDuplicateOpenItems(
      mergeByUpdatedAt(a.items, b.items),
    ).sort((x, y) => x.order - y.order);

    out.push({
      id: a.id,
      name: latest.name,
      icon: latest.icon,
      updatedAt: Math.max(a.updatedAt, b.updatedAt),
      deletedAt: latest.deletedAt,
      categories,
      items,
      recentItems: latest.recentItems ?? a.recentItems ?? [],
    });
  }
  return out;
}
