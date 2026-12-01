import type { RecentItem, RestockSuggestion, ShoppingItem } from '../types/shopping';
import { getCanonicalProductKey } from './quantityMerge';

export const TWELVE_HOURS_MS = 12 * 3600 * 1000;
export const DAY_MS = 86_400_000;

export const DEFAULT_CATEGORY_CADENCE_DAYS: Record<string, number> = {
  produce: 5,
  bakery: 4,
  dairy: 6,
  meat: 7,
  fish: 10,
  drinks: 7,
  snacks: 10,
  frozen: 14,
  pantry: 14,
  baking: 28,
  household: 21,
  other: 14,
};

/**
 * Hängt einen Kaufzeitstempel aufsteigend an, fasst Mehrfachtipps innerhalb von 12 Stunden
 * zu einem einzelnen Einkauf zusammen und behält maximal die letzten 12 Zeitstempel.
 */
export function appendPurchaseTimestamp(existing: number[] | undefined, now: number): number[] {
  const sorted = [...(existing ?? [])]
    .filter((t) => Number.isFinite(t) && t > 1)
    .sort((a, b) => a - b);

  if (sorted.length === 0 || Math.abs(now - sorted[sorted.length - 1]) >= TWELVE_HOURS_MS) {
    // Auch Duplikate nahe eines bestehenden Timestamps in der Mitte vermeiden
    const tooClose = sorted.some((t) => Math.abs(now - t) < TWELVE_HOURS_MS);
    if (!tooClose) {
      sorted.push(now);
      sorted.sort((a, b) => a - b);
    }
  }

  return sorted.slice(-12);
}

/**
 * Berechnet den stabilen Kauf-Rhythmus in Tagen aus historischen Kaufzeitstempeln.
 * Verwendet bei >= 3 Intervallen den Median, um Ausreißer (z. B. Urlaub) abzufedern.
 */
export function computeAvgIntervalDays(timestamps: number[] | undefined): number | undefined {
  if (!timestamps || timestamps.length < 2) return undefined;
  const sorted = [...timestamps].sort((a, b) => a - b);

  const deltas: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const days = (sorted[i] - sorted[i - 1]) / DAY_MS;
    if (days >= 0.5 && days <= 120) {
      deltas.push(days);
    }
  }

  if (deltas.length === 0) return undefined;

  let raw: number;
  if (deltas.length >= 3) {
    const s = [...deltas].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    raw = s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  } else {
    raw = deltas.reduce((sum, d) => sum + d, 0) / deltas.length;
  }

  return Math.max(1, Math.round(raw * 10) / 10);
}

/**
 * Ermittelt fällige Nachkauf-Vorschläge aus der Kaufhistorie ohne Vorrats-Buchhaltung.
 */
export function getRestockSuggestions(
  recentItems: RecentItem[],
  openItems: ShoppingItem[],
  now = Date.now(),
  limit = 8,
): RestockSuggestion[] {
  const openKeys = new Set(
    openItems
      .filter((i) => !i.deletedAt && !i.checked)
      .map((i) => getCanonicalProductKey(i.name))
      .filter(Boolean),
  );

  const candidates: Array<RestockSuggestion & { score: number }> = [];

  for (const r of recentItems) {
    const key = getCanonicalProductKey(r.name);
    if (!key || openKeys.has(key)) continue;
    if (r.snoozedUntil && r.snoozedUntil > now) continue;

    const lastPurchaseAt =
      r.purchaseTimestamps && r.purchaseTimestamps.length > 0
        ? r.purchaseTimestamps[r.purchaseTimestamps.length - 1]
        : r.lastUsedAt;

    if (!lastPurchaseAt || lastPurchaseAt <= 1) continue;

    let baseDays: number;
    let confidence: 'learned' | 'estimated';

    if ((r.purchaseTimestamps?.length ?? 0) >= 2 && r.avgIntervalDays) {
      baseDays = r.avgIntervalDays;
      confidence = 'learned';
    } else if (r.useCount >= 2) {
      baseDays = DEFAULT_CATEGORY_CADENCE_DAYS[r.categoryId] ?? 10;
      confidence = 'estimated';
    } else {
      continue;
    }

    const stretch = Math.min(2.5, Math.max(1, r.intervalStretchFactor ?? 1));
    const expectedIntervalDays = Math.max(1, Math.round(baseDays * stretch * 10) / 10);
    const daysSinceLast = (now - lastPurchaseAt) / DAY_MS;

    if (daysSinceLast < 1) continue;

    const dueRatio = daysSinceLast / expectedIntervalDays;
    if (dueRatio < 0.85) continue;

    const roundedSince = Math.round(daysSinceLast);
    const roundedExpected = Math.round(expectedIntervalDays);
    const reasonLabel =
      confidence === 'learned'
        ? `vor ${roundedSince} T. · Ø ${roundedExpected} T.`
        : `zuletzt vor ${roundedSince} T.`;

    const quantity =
      typeof r.typicalQuantity === 'number' && Number.isFinite(r.typicalQuantity) && r.typicalQuantity > 0
        ? r.typicalQuantity
        : 1;

    const score =
      (confidence === 'learned' ? 2 : 0) +
      Math.min(dueRatio, 3) +
      Math.min(r.useCount, 10) * 0.05;

    candidates.push({
      name: r.name,
      categoryId: r.categoryId,
      icon: r.icon,
      quantity,
      unit: r.defaultUnit || '×',
      daysSinceLast: Math.round(daysSinceLast * 10) / 10,
      expectedIntervalDays,
      dueRatio: Math.round(dueRatio * 100) / 100,
      confidence,
      reasonLabel,
      score,
    });
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ score: _score, ...rest }) => rest);
}
