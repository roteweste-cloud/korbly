import type {
  Category,
  RouteSuggestion,
  ShoppingItem,
  ShoppingTripRouteSample,
} from '../types/shopping';
import { getCanonicalProductKey } from './quantityMerge';

function computeMedian(nums: number[]): number {
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Extrahiert aus abgehakten Artikeln eines Einkaufs ein anonymes Laufweg-Muster
 * (Kategorie-Reihenfolge über Median-Position + Artikel-Reihenfolge pro Kategorie).
 */
export function extractTripRouteSample(
  items: ShoppingItem[],
  now = Date.now(),
): ShoppingTripRouteSample | null {
  const checked = items
    .filter((it) => !it.deletedAt && it.checked && typeof it.checkedAt === 'number')
    .sort((a, b) => (a.checkedAt ?? 0) - (b.checkedAt ?? 0));

  if (checked.length < 3) return null;

  const ranksByCategory = new Map<string, number[]>();
  const keysByCategory = new Map<string, string[]>();

  checked.forEach((item, rank) => {
    const ranks = ranksByCategory.get(item.categoryId) ?? [];
    ranks.push(rank);
    ranksByCategory.set(item.categoryId, ranks);

    const key = getCanonicalProductKey(item.name);
    if (key) {
      const keys = keysByCategory.get(item.categoryId) ?? [];
      if (!keys.includes(key)) {
        keys.push(key);
        keysByCategory.set(item.categoryId, keys);
      }
    }
  });

  if (ranksByCategory.size < 2) return null;

  const categorySequence = Array.from(ranksByCategory.entries())
    .map(([categoryId, ranks]) => ({
      categoryId,
      medianRank: computeMedian(ranks),
      firstRank: ranks[0],
    }))
    .sort((a, b) => a.medianRank - b.medianRank || a.firstRank - b.firstRank)
    .map((entry) => entry.categoryId);

  const itemSequenceByCategory: Record<string, string[]> = {};
  for (const [catId, keys] of keysByCategory.entries()) {
    if (keys.length >= 2) {
      itemSequenceByCategory[catId] = keys;
    }
  }

  return {
    id: `trip_${now}_${checked.length}`,
    completedAt: now,
    categorySequence,
    itemSequenceByCategory,
  };
}

/**
 * Berechnet aus bisherigen Einkaufs-Musterproben einen konkreten Laufweg-Vorschlag,
 * falls sich die gelernte Reihenfolge von der aktuellen Kategorie-Reihenfolge unterscheidet.
 */
export function computeRouteSuggestion(
  categories: Category[],
  samples: ShoppingTripRouteSample[],
  dismissedSignature?: string,
): RouteSuggestion | null {
  const activeCategories = categories
    .filter((c) => !c.deletedAt)
    .sort((a, b) => a.order - b.order);

  if (activeCategories.length < 2) return null;

  const validSingleTrip =
    samples.length === 1 && samples[0].categorySequence.length >= 4;
  if (samples.length < 2 && !validSingleTrip) return null;

  const activeMap = new Map(activeCategories.map((c) => [c.id, c]));
  const activeIdSet = new Set(activeCategories.map((c) => c.id));

  const catScores = new Map<string, { weightedSum: number; totalWeight: number }>();
  const itemScoresByCat = new Map<
    string,
    Map<string, { weightedSum: number; totalWeight: number }>
  >();

  samples.forEach((sample, idx) => {
    const weight = 1 + idx * 0.25;
    const seq = sample.categorySequence.filter((id) => activeIdSet.has(id));
    if (seq.length >= 2) {
      seq.forEach((catId, rank) => {
        const normPos = rank / (seq.length - 1);
        const cur = catScores.get(catId) ?? { weightedSum: 0, totalWeight: 0 };
        cur.weightedSum += normPos * weight;
        cur.totalWeight += weight;
        catScores.set(catId, cur);
      });
    }

    for (const [catId, itemKeys] of Object.entries(sample.itemSequenceByCategory)) {
      if (!activeIdSet.has(catId) || itemKeys.length < 2) continue;
      let catItemMap = itemScoresByCat.get(catId);
      if (!catItemMap) {
        catItemMap = new Map();
        itemScoresByCat.set(catId, catItemMap);
      }
      itemKeys.forEach((key, rank) => {
        const normPos = rank / (itemKeys.length - 1);
        const cur = catItemMap!.get(key) ?? { weightedSum: 0, totalWeight: 0 };
        cur.weightedSum += normPos * weight;
        cur.totalWeight += weight;
        catItemMap!.set(key, cur);
      });
    }
  });

  if (catScores.size < 2) return null;

  const currentOrder = activeCategories.map((c) => c.id);
  const currentIndexMap = new Map(currentOrder.map((id, idx) => [id, idx]));

  // Unbeobachtete Kategorien behalten ihre relativen Slots; beobachtete sortieren sich in deren Slots ein
  const observedSlots: number[] = [];
  const observedIds: string[] = [];
  currentOrder.forEach((id, idx) => {
    if (catScores.has(id)) {
      observedSlots.push(idx);
      observedIds.push(id);
    }
  });

  const sortedObserved = [...observedIds].sort((a, b) => {
    const sa = catScores.get(a)!;
    const sb = catScores.get(b)!;
    const avgA = sa.weightedSum / sa.totalWeight;
    const avgB = sb.weightedSum / sb.totalWeight;
    if (Math.abs(avgA - avgB) > 0.001) return avgA - avgB;
    return (currentIndexMap.get(a) ?? 0) - (currentIndexMap.get(b) ?? 0);
  });

  const suggestedCategoryIds = [...currentOrder];
  observedSlots.forEach((slotIdx, i) => {
    suggestedCategoryIds[slotIdx] = sortedObserved[i];
  });

  let changedCount = 0;
  for (let i = 0; i < currentOrder.length; i++) {
    if (currentOrder[i] !== suggestedCategoryIds[i]) {
      changedCount++;
    }
  }

  if (changedCount === 0) return null;

  const signature = suggestedCategoryIds.join(',');
  if (dismissedSignature && signature === dismissedSignature) {
    return null;
  }

  const previewCategories = sortedObserved
    .map((id) => activeMap.get(id))
    .filter((c): c is Category => Boolean(c))
    .map((c) => ({ id: c.id, name: c.name, icon: c.icon }));

  const itemOrderByCategory: Record<string, string[]> = {};
  for (const [catId, keyMap] of itemScoresByCat.entries()) {
    if (keyMap.size < 2) continue;
    itemOrderByCategory[catId] = Array.from(keyMap.entries())
      .sort((a, b) => a[1].weightedSum / a[1].totalWeight - b[1].weightedSum / b[1].totalWeight)
      .map(([key]) => key);
  }

  return {
    signature,
    tripCount: samples.length,
    suggestedCategoryIds,
    previewCategories,
    changedCount,
    itemOrderByCategory,
  };
}
