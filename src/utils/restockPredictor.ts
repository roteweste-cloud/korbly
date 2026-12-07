import type {
  RecentItem,
  RestockSuggestion,
  ShoppingItem,
  SmartHistoryItem,
} from '../types/shopping';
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

/**
 * Typische Saisonmonate (0 = Januar .. 11 = Dezember) für saisonale Artikel
 * im deutschsprachigen Raum. Wird nur auf bereits gekaufte Artikel in der Historie angewendet.
 */
const SEASONAL_ITEM_MONTHS: Array<{ keywords: string[]; months: number[] }> = [
  // Frühling
  { keywords: ['spargel'], months: [3, 4, 5] },
  { keywords: ['bärlauch', 'baerlauch'], months: [2, 3, 4] },
  { keywords: ['rhabarber'], months: [3, 4, 5] },
  { keywords: ['radieschen'], months: [3, 4, 5, 6] },
  // Sommer
  { keywords: ['erdbeer'], months: [4, 5, 6, 7] },
  { keywords: ['wassermelone', 'honigmelone', 'melone'], months: [5, 6, 7, 8] },
  { keywords: ['kirsch'], months: [5, 6, 7] },
  { keywords: ['himbeer', 'heidelbeer', 'blaubeer', 'johannisbeer', 'brombeer'], months: [5, 6, 7, 8] },
  { keywords: ['pfirsich', 'nektarine', 'aprikose'], months: [5, 6, 7, 8] },
  { keywords: ['grillwurst', 'grillkäse', 'grillfleisch', 'grillkohle', 'holzkohle'], months: [4, 5, 6, 7, 8] },
  { keywords: ['sonnencreme', 'sonnenmilch'], months: [4, 5, 6, 7, 8] },
  { keywords: ['speiseeis', 'stieleis', 'eis am stiel'], months: [5, 6, 7, 8] },
  // Herbst
  { keywords: ['kürbis', 'kuerbis', 'hokkaido'], months: [8, 9, 10] },
  { keywords: ['federweißer', 'federweisser'], months: [8, 9, 10] },
  { keywords: ['zwetschge', 'pflaume', 'mirabelle'], months: [7, 8, 9] },
  { keywords: ['pfifferling', 'steinpilz'], months: [7, 8, 9, 10] },
  { keywords: ['marone', 'esskastanie'], months: [9, 10, 11] },
  { keywords: ['weintraub'], months: [8, 9, 10] },
  // Winter
  { keywords: ['mandarine', 'clementine', 'satsuma'], months: [10, 11, 0, 1] },
  { keywords: ['orange', 'blutorange', 'apfelsine'], months: [10, 11, 0, 1, 2] },
  { keywords: ['grünkohl', 'gruenkohl'], months: [10, 11, 0, 1] },
  { keywords: ['rosenkohl'], months: [9, 10, 11, 0, 1] },
  { keywords: ['rotkohl', 'blaukraut'], months: [9, 10, 11, 0, 1] },
  { keywords: ['feldsalat'], months: [9, 10, 11, 0, 1, 2] },
  { keywords: ['lebkuchen', 'spekulatius', 'stollen', 'christstollen', 'dominostein', 'zimtstern'], months: [9, 10, 11] },
  { keywords: ['glühwein', 'gluehwein', 'kinderpunsch'], months: [10, 11, 0, 1] },
  { keywords: ['raclette', 'fondue'], months: [10, 11, 0, 1] },
];

function circularMonthDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 12;
  return Math.min(diff, 12 - diff);
}

function getCatalogSeasonality(itemName: string, currentMonth: number): 'in-season' | 'off-season' | 'neutral' {
  const lower = itemName.toLowerCase();
  for (const entry of SEASONAL_ITEM_MONTHS) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      if (entry.months.includes(currentMonth)) {
        return 'in-season';
      }
      const minDist = Math.min(...entry.months.map((m) => circularMonthDistance(m, currentMonth)));
      if (minDist >= 3) {
        return 'off-season';
      }
      return 'neutral';
    }
  }
  return 'neutral';
}

function getLearnedSeasonalityBoost(item: RecentItem, currentMonth: number): number {
  const monthCounts: Record<number, number> = {};
  if (item.purchaseMonthCounts) {
    for (const [mStr, count] of Object.entries(item.purchaseMonthCounts)) {
      const m = Number(mStr);
      if (Number.isInteger(m) && m >= 0 && m <= 11 && count > 0) {
        monthCounts[m] = (monthCounts[m] ?? 0) + count;
      }
    }
  } else if (item.purchaseTimestamps && item.purchaseTimestamps.length > 0) {
    for (const ts of item.purchaseTimestamps) {
      if (Number.isFinite(ts) && ts > 1) {
        const m = new Date(ts).getMonth();
        monthCounts[m] = (monthCounts[m] ?? 0) + 1;
      }
    }
  }

  const total = Object.values(monthCounts).reduce((sum, c) => sum + c, 0);
  if (total < 2) return 0;

  let nearSeasonCount = 0;
  for (const [mStr, count] of Object.entries(monthCounts)) {
    if (circularMonthDistance(Number(mStr), currentMonth) <= 1) {
      nearSeasonCount += count;
    }
  }

  const share = nearSeasonCount / total;
  if (nearSeasonCount >= 2 && share >= 0.5) {
    return 2.4 + share * 0.8;
  }
  return 0;
}

/**
 * Einheitliche, intelligent sortierte Historie bereits gekaufter Artikel,
 * die aktuell noch nicht auf der Einkaufsliste stehen:
 * 1. Regelmäßig gekaufte & fällige Artikel (z. B. wöchentlich) ganz oben
 * 2. Saisonal typische Artikel der aktuellen Jahreszeit rücken nach oben
 * 3. Selten gekaufte oder gesnoozte Artikel landen weiter unten
 */
export function getSmartHistoryItems(
  recentItems: RecentItem[],
  openItems: ShoppingItem[],
  now = Date.now(),
): SmartHistoryItem[] {
  const openKeys = new Set<string>();
  const openLower = new Set<string>();
  for (const item of openItems) {
    if (item.deletedAt || item.checked) continue;
    const key = getCanonicalProductKey(item.name);
    if (key) openKeys.add(key);
    openLower.add(item.name.trim().toLowerCase());
  }

  const currentMonth = new Date(now).getMonth();
  const seenKeys = new Set<string>();
  const results: SmartHistoryItem[] = [];

  for (const r of recentItems) {
    const cleanName = r.name.trim();
    if (!cleanName) continue;
    const key = getCanonicalProductKey(cleanName) || cleanName.toLowerCase();
    if (openKeys.has(key) || openLower.has(cleanName.toLowerCase()) || seenKeys.has(key)) {
      continue;
    }
    seenKeys.add(key);

    const lastPurchaseAt =
      r.purchaseTimestamps && r.purchaseTimestamps.length > 0
        ? r.purchaseTimestamps[r.purchaseTimestamps.length - 1]
        : r.lastUsedAt;
    const daysSinceLast =
      lastPurchaseAt && lastPurchaseAt > 1 ? Math.max(0, (now - lastPurchaseAt) / DAY_MS) : 0;

    const snoozed = Boolean(r.snoozedUntil && r.snoozedUntil > now);
    const hasLearnedInterval = (r.purchaseTimestamps?.length ?? 0) >= 2 && Boolean(r.avgIntervalDays);
    const baseDays = hasLearnedInterval
      ? r.avgIntervalDays!
      : r.useCount >= 2
        ? DEFAULT_CATEGORY_CADENCE_DAYS[r.categoryId] ?? 10
        : undefined;

    const learnedSeasonBoost = getLearnedSeasonalityBoost(r, currentMonth);
    const catalogSeason = getCatalogSeasonality(cleanName, currentMonth);
    const isOffSeason = catalogSeason === 'off-season' && learnedSeasonBoost === 0;

    const stretch = Math.min(2.5, Math.max(1, r.intervalStretchFactor ?? 1));
    const expectedIntervalDays = baseDays
      ? Math.max(1, Math.round(baseDays * stretch * 10) / 10)
      : undefined;
    const dueRatio =
      expectedIntervalDays && daysSinceLast >= 1 ? daysSinceLast / expectedIntervalDays : 0;
    const isDue = !snoozed && !isOffSeason && Boolean(expectedIntervalDays) && dueRatio >= 0.85;

    // 1. Regelmäßigkeit & Fälligkeit
    let restockScore = 0;
    if (isDue && expectedIntervalDays) {
      const cadenceBonus = expectedIntervalDays <= 10 ? 3.5 : expectedIntervalDays <= 16 ? 2.0 : 1.0;
      const confidenceBonus = hasLearnedInterval ? 2.0 : 0.8;
      restockScore = cadenceBonus + confidenceBonus + Math.min(dueRatio, 2.5) * 1.4;
    } else if (!snoozed && !isOffSeason && expectedIntervalDays && expectedIntervalDays <= 10 && r.useCount >= 3) {
      // Sehr regelmäßige Wochenartikel bleiben auch kurz nach dem Kauf weit oben
      restockScore = 1.6;
    }

    // 2. Gewohnheits- / Häufigkeitswert
    const effectiveCount = Math.max(r.useCount, r.purchaseTimestamps?.length ?? 0);
    const habitScore = Math.log2(1 + effectiveCount) * 1.25;

    // 3. Saisonalität (persönlich gelernt + deutscher Saisonkalender)
    let seasonalScore = learnedSeasonBoost;
    if (catalogSeason === 'in-season') {
      seasonalScore = Math.max(seasonalScore, 3.2);
    } else if (isOffSeason) {
      seasonalScore -= 2.2;
    }
    const isSeasonal = seasonalScore >= 2.0;

    // 4. Sanfter Aktualitäts-Tiebreaker
    const recencyScore =
      lastPurchaseAt && lastPurchaseAt > 1 ? Math.max(0, 1 - daysSinceLast / 90) * 0.6 : 0;

    const snoozePenalty = snoozed ? -5 : 0;
    const score =
      Math.round((restockScore + habitScore + seasonalScore + recencyScore + snoozePenalty) * 100) /
      100;

    let tier: SmartHistoryItem['tier'];
    if (isDue) {
      tier = 'regular-due';
    } else if (isSeasonal) {
      tier = 'seasonal';
    } else if (effectiveCount >= 3 || (expectedIntervalDays !== undefined && expectedIntervalDays <= 10)) {
      tier = 'frequent';
    } else {
      tier = 'occasional';
    }

    let hintLabel: string | undefined;
    if (isDue && expectedIntervalDays) {
      hintLabel = hasLearnedInterval
        ? `alle ~${Math.round(expectedIntervalDays)} T.`
        : `vor ${Math.round(daysSinceLast)} T.`;
    } else if (isSeasonal) {
      hintLabel = 'Saison';
    }

    const quantity =
      typeof r.typicalQuantity === 'number' && Number.isFinite(r.typicalQuantity) && r.typicalQuantity > 0
        ? r.typicalQuantity
        : 1;

    results.push({
      name: cleanName,
      categoryId: r.categoryId,
      icon: r.icon,
      quantity,
      unit: r.defaultUnit || '×',
      score,
      tier,
      isDue,
      isSeasonal,
      hintLabel,
      snoozed,
    });
  }

  return results.sort((a, b) => b.score - a.score);
}
