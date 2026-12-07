import { beforeEach, describe, expect, it } from 'vitest';
import { useShoppingStore } from '../store/useShoppingStore';
import type { RecentItem } from '../types/shopping';
import {
  appendPurchaseTimestamp,
  computeAvgIntervalDays,
  DAY_MS,
  getRestockSuggestions,
  getSmartHistoryItems,
} from '../utils/restockPredictor';

describe('Feature #2: Smarte Nachkauf-Vorhersage ("Bald leer?")', () => {
  beforeEach(() => {
    useShoppingStore.getState().resetDemoData();
  });

  it('appendPurchaseTimestamp fasst Mehrfachtipps innerhalb 12h zusammen und deckelt auf 12 Einträge', () => {
    const base = 1_700_000_000_000;
    let list = appendPurchaseTimestamp(undefined, base);
    list = appendPurchaseTimestamp(list, base + 2 * 3600 * 1000); // nur 2h später -> ignoriert
    expect(list).toHaveLength(1);

    for (let i = 1; i <= 15; i++) {
      list = appendPurchaseTimestamp(list, base + i * 3 * DAY_MS);
    }
    expect(list).toHaveLength(12);
    expect(list[0]).toBe(base + 4 * 3 * DAY_MS);
  });

  it('computeAvgIntervalDays berechnet stabilen Median-Rhythmus trotz Urlaubs-Ausreißer', () => {
    const t0 = 1_700_000_000_000;
    // Abstände: 5 Tage, 5 Tage, 28 Tage (Urlaub), 5 Tage
    const timestamps = [
      t0,
      t0 + 5 * DAY_MS,
      t0 + 10 * DAY_MS,
      t0 + 38 * DAY_MS,
      t0 + 43 * DAY_MS,
    ];
    expect(computeAvgIntervalDays(timestamps)).toBe(5);
  });

  it('schlägt fällige Artikel mit typischer Menge vor und blendet offene / gesnoozte Artikel aus', () => {
    const now = 1_700_100_000_000;
    const recent: RecentItem[] = [
      {
        name: 'Hafermilch',
        categoryId: 'dairy',
        icon: '🥛',
        defaultUnit: 'L',
        useCount: 5,
        lastUsedAt: now - 5 * DAY_MS,
        typicalQuantity: 2,
        purchaseTimestamps: [now - 15 * DAY_MS, now - 10 * DAY_MS, now - 5 * DAY_MS],
        avgIntervalDays: 5,
      },
      {
        name: 'Kaffeebohnen',
        categoryId: 'drinks',
        icon: '☕',
        defaultUnit: 'Pkg',
        useCount: 4,
        lastUsedAt: now - 14 * DAY_MS,
        typicalQuantity: 1,
        purchaseTimestamps: [now - 28 * DAY_MS, now - 14 * DAY_MS],
        avgIntervalDays: 14,
        snoozedUntil: now + 3 * DAY_MS,
      },
      {
        name: 'Äpfel',
        categoryId: 'produce',
        icon: '🍎',
        defaultUnit: '×',
        useCount: 6,
        lastUsedAt: now - 6 * DAY_MS,
        typicalQuantity: 6,
        purchaseTimestamps: [now - 12 * DAY_MS, now - 6 * DAY_MS],
        avgIntervalDays: 6,
      },
    ];

    // Äpfel stehen schon offen auf der Liste -> dürfen nicht vorgeschlagen werden
    const openItems = [
      {
        id: 'open_1',
        name: 'Äpfel',
        quantity: 6,
        unit: '×',
        categoryId: 'produce',
        icon: '🍎',
        order: 0,
        checked: false,
        updatedAt: now,
      },
    ];

    const suggestions = getRestockSuggestions(recent, openItems, now);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]).toMatchObject({
      name: 'Hafermilch',
      quantity: 2,
      unit: 'L',
      confidence: 'learned',
    });
  });

  it('Store-Integration: Abhaken lernt typische Menge & snoozeRestockSuggestion streckt Intervall', () => {
    const store = useShoppingStore.getState();
    store.addItem({ name: 'Sojamilch', quantity: 3, unit: 'L', categoryId: 'dairy' });
    const list = useShoppingStore
      .getState()
      .lists.find((l) => l.id === store.activeListId)!;
    const item = list.items.find((i) => i.name === 'Sojamilch')!;

    useShoppingStore.getState().toggleCheckItem(item.id);
    useShoppingStore.getState().clearCheckedItems();

    let updatedRecent = useShoppingStore
      .getState()
      .lists.find((l) => l.id === store.activeListId)!
      .recentItems.find((r) => r.name === 'Sojamilch')!;

    expect(updatedRecent.typicalQuantity).toBe(3);
    expect(updatedRecent.purchaseTimestamps).toHaveLength(1);

    useShoppingStore.getState().snoozeRestockSuggestion('Sojamilch');
    updatedRecent = useShoppingStore
      .getState()
      .lists.find((l) => l.id === store.activeListId)!
      .recentItems.find((r) => r.name === 'Sojamilch')!;

    expect(updatedRecent.intervalStretchFactor).toBe(1.25);
    expect(updatedRecent.snoozedUntil).toBeGreaterThan(Date.now());
  });
});

describe('Einheitliche intelligente Historie (getSmartHistoryItems)', () => {
  it('sortiert regelmäßig wöchentlich gekaufte fehlende Artikel ganz oben vor selten gekauften', () => {
    const now = new Date('2026-12-07T12:00:00Z').getTime();
    const recent: RecentItem[] = [
      {
        name: 'Trüffelöl',
        categoryId: 'pantry',
        icon: '🫒',
        defaultUnit: '×',
        useCount: 1,
        lastUsedAt: now - 3 * DAY_MS,
      },
      {
        name: 'Vollmilch',
        categoryId: 'dairy',
        icon: '🥛',
        defaultUnit: 'L',
        useCount: 8,
        lastUsedAt: now - 7 * DAY_MS,
        typicalQuantity: 2,
        purchaseTimestamps: [now - 21 * DAY_MS, now - 14 * DAY_MS, now - 7 * DAY_MS],
        avgIntervalDays: 7,
      },
    ];

    const history = getSmartHistoryItems(recent, [], now);
    expect(history.map((h) => h.name)).toEqual(['Vollmilch', 'Trüffelöl']);
    expect(history[0].isDue).toBe(true);
    expect(history[0].tier).toBe('regular-due');
    expect(history[1].tier).toBe('occasional');
  });

  it('hebt saisonal passende Artikel im Dezember (Mandarinen/Lebkuchen) an und stuft Sommerartikel (Wassermelone) ab', () => {
    const decemberNow = new Date('2026-12-07T12:00:00Z').getTime();
    const recent: RecentItem[] = [
      {
        name: 'Wassermelone',
        categoryId: 'produce',
        icon: '🍉',
        defaultUnit: '×',
        useCount: 2,
        lastUsedAt: decemberNow - 150 * DAY_MS,
      },
      {
        name: 'Backpulver',
        categoryId: 'baking',
        icon: '🧂',
        defaultUnit: 'Pkg',
        useCount: 1,
        lastUsedAt: decemberNow - 40 * DAY_MS,
      },
      {
        name: 'Mandarinen',
        categoryId: 'produce',
        icon: '🍊',
        defaultUnit: 'Netz',
        useCount: 2,
        lastUsedAt: decemberNow - 20 * DAY_MS,
      },
    ];

    const history = getSmartHistoryItems(recent, [], decemberNow);
    expect(history[0].name).toBe('Mandarinen');
    expect(history[0].isSeasonal).toBe(true);
    expect(history[history.length - 1].name).toBe('Wassermelone');
  });

  it('erkennt persönlich gelernte Saisonalität über purchaseMonthCounts', () => {
    const juneNow = new Date('2026-06-15T12:00:00Z').getTime();
    const recent: RecentItem[] = [
      {
        name: 'Spezialgewürz',
        categoryId: 'baking',
        icon: '🧂',
        defaultUnit: '×',
        useCount: 2,
        lastUsedAt: juneNow - 30 * DAY_MS,
      },
      {
        name: 'Eistee Pfirsich',
        categoryId: 'drinks',
        icon: '🧋',
        defaultUnit: 'L',
        useCount: 3,
        lastUsedAt: juneNow - 360 * DAY_MS,
        purchaseMonthCounts: { 5: 3, 6: 2 }, // Juni/Juli
      },
    ];

    const history = getSmartHistoryItems(recent, [], juneNow);
    expect(history[0].name).toBe('Eistee Pfirsich');
    expect(history[0].isSeasonal).toBe(true);
  });
});
