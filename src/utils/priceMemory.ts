import type {
  PriceRecord,
  ProductPriceMemory,
  ReceiptLineItem,
  ShoppingItem,
} from '../types/shopping';
import { getCanonicalProductKey, normalizeUnitCanonical } from './quantityMerge';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatEur(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(2).replace('.', ',')} €`;
}

function toGrams(qty: number, unit: string): number | null {
  if (unit === 'g') return qty;
  if (unit === 'kg') return qty * 1000;
  return null;
}

function toMl(qty: number, unit: string): number | null {
  if (unit === 'ml') return qty;
  if (unit === 'L') return qty * 1000;
  return null;
}

/**
 * Skaliert einen gespeicherten Preis auf die gewünschte Zielmenge und -einheit.
 */
export function computeScaledPrice(
  record: PriceRecord,
  targetQty: number,
  targetUnit: string,
): number {
  const recQty = Math.max(0.01, record.quantity || 1);
  const recUnit = normalizeUnitCanonical(record.unit);
  const tgtQty = Math.max(0.01, targetQty || 1);
  const tgtUnit = normalizeUnitCanonical(targetUnit);

  if (recUnit === tgtUnit) {
    return (record.priceEur / recQty) * tgtQty;
  }

  const recG = toGrams(recQty, recUnit);
  const tgtG = toGrams(tgtQty, tgtUnit);
  if (recG !== null && tgtG !== null && recG > 0) {
    return (record.priceEur / recG) * tgtG;
  }

  const recMl = toMl(recQty, recUnit);
  const tgtMl = toMl(tgtQty, tgtUnit);
  if (recMl !== null && tgtMl !== null && recMl > 0) {
    return (record.priceEur / recMl) * tgtMl;
  }

  if (tgtUnit === '×' && recUnit !== '×') {
    return tgtQty * record.priceEur;
  }

  return record.priceEur;
}

export interface ItemPriceEstimate {
  estimatedEur: number;
  storeName: string;
  recordedAt: number;
  cheaperAt?: {
    storeName: string;
    estimatedEur: number;
    savingsEur: number;
  };
}

function storeMatches(recordStore: string, preferredStore: string): boolean {
  const a = recordStore.trim().toLowerCase();
  const b = preferredStore.trim().toLowerCase();
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

/**
 * Schätzt den aktuellen Preis eines Einkaufsartikels anhand des Preisgedächtnisses
 * (bevorzugt den aktuellen Markt, vergleicht aber auch günstigere Alternativen).
 */
export function estimateItemPrice(
  item: Pick<ShoppingItem, 'name' | 'quantity' | 'unit'>,
  priceHistory: Record<string, ProductPriceMemory>,
  preferredStoreName?: string,
): ItemPriceEstimate | null {
  const key = getCanonicalProductKey(item.name);
  if (!key) return null;
  const mem = priceHistory[key];
  if (!mem || mem.records.length === 0) return null;

  const sortedByNewest = [...mem.records].sort((a, b) => b.recordedAt - a.recordedAt);
  const preferredRecord = preferredStoreName
    ? sortedByNewest.find((r) => storeMatches(r.storeName, preferredStoreName))
    : undefined;

  const chosen = preferredRecord ?? sortedByNewest[0];
  const estimatedEur = round2(computeScaledPrice(chosen, item.quantity, item.unit));

  // Neuesten Preis pro unterschiedlichem Markt vergleichen
  const latestPerStore = new Map<string, PriceRecord>();
  for (const r of sortedByNewest) {
    const storeKey = r.storeName.trim().toLowerCase();
    if (!storeKey || latestPerStore.has(storeKey)) continue;
    latestPerStore.set(storeKey, r);
  }

  let cheapestAlt: { storeName: string; estimatedEur: number } | null = null;
  for (const [storeKey, rec] of latestPerStore.entries()) {
    if (storeKey === chosen.storeName.trim().toLowerCase()) continue;
    const altPrice = round2(computeScaledPrice(rec, item.quantity, item.unit));
    if (!cheapestAlt || altPrice < cheapestAlt.estimatedEur) {
      cheapestAlt = { storeName: rec.storeName, estimatedEur: altPrice };
    }
  }

  let cheaperAt: ItemPriceEstimate['cheaperAt'];
  if (
    cheapestAlt &&
    cheapestAlt.estimatedEur < estimatedEur * 0.9 &&
    estimatedEur - cheapestAlt.estimatedEur >= 0.2
  ) {
    cheaperAt = {
      storeName: cheapestAlt.storeName,
      estimatedEur: cheapestAlt.estimatedEur,
      savingsEur: round2(estimatedEur - cheapestAlt.estimatedEur),
    };
  }

  return {
    estimatedEur,
    storeName: chosen.storeName,
    recordedAt: chosen.recordedAt,
    cheaperAt,
  };
}

export interface CartBudgetSummary {
  openEstimateEur: number;
  checkedEstimateEur: number;
  totalEstimateEur: number;
  knownCount: number;
  totalCount: number;
}

export function estimateCartBudget(
  items: ShoppingItem[],
  priceHistory: Record<string, ProductPriceMemory>,
  listName?: string,
): CartBudgetSummary {
  const active = items.filter((i) => !i.deletedAt);
  let openEstimateEur = 0;
  let checkedEstimateEur = 0;
  let knownCount = 0;

  for (const item of active) {
    const est = estimateItemPrice(item, priceHistory, listName);
    if (est) {
      knownCount++;
      if (item.checked) {
        checkedEstimateEur += est.estimatedEur;
      } else {
        openEstimateEur += est.estimatedEur;
      }
    }
  }

  return {
    openEstimateEur: round2(openEstimateEur),
    checkedEstimateEur: round2(checkedEstimateEur),
    totalEstimateEur: round2(openEstimateEur + checkedEstimateEur),
    knownCount,
    totalCount: active.length,
  };
}

/**
 * Erstellt eine kompakte WhatsApp-/Zwischenablage-Zusammenfassung für den WG-/Paar-Split.
 */
export function buildSplitSummaryText(
  storeName: string,
  items: ReceiptLineItem[],
  splitPeopleCount: number,
  purchasedAt = Date.now(),
): string {
  const people = Math.max(1, Math.round(splitPeopleCount));
  const sharedItems = items.filter((i) => !i.isPrivate);
  const privateItems = items.filter((i) => i.isPrivate);

  const sharedTotal = round2(sharedItems.reduce((sum, i) => sum + i.totalPriceEur, 0));
  const privateTotal = round2(privateItems.reduce((sum, i) => sum + i.totalPriceEur, 0));
  const total = round2(sharedTotal + privateTotal);
  const perPerson = round2(sharedTotal / people);

  const dateStr = new Date(purchasedAt).toLocaleDateString('de-DE');
  const lines = [
    `🧾 Einkauf ${storeName} (${dateStr})`,
    `Gesamt: ${formatEur(total)}`,
    `Gemeinsam (${sharedItems.length} Artikel): ${formatEur(sharedTotal)} → je ${formatEur(perPerson)} (bei ${people} Pers.)`,
  ];

  if (privateItems.length > 0) {
    const privNames = privateItems
      .map((i) => `${i.normalizedName} (${formatEur(i.totalPriceEur)})`)
      .join(', ');
    lines.push(`Privat rausgerechnet: ${formatEur(privateTotal)} (${privNames})`);
  }

  return lines.join('\n');
}
