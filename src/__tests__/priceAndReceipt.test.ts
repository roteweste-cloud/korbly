import { beforeEach, describe, expect, it } from 'vitest';
import { parseReceiptTextLocally } from '../services/receipt/receiptParser';
import { useShoppingStore } from '../store/useShoppingStore';
import type { ProductPriceMemory, ReceiptLineItem, ShoppingItem } from '../types/shopping';
import {
  buildSplitSummaryText,
  estimateCartBudget,
  estimateItemPrice,
} from '../utils/priceMemory';

describe('Feature #17: Kassenbon-Scanner, Preis-Gedächtnis & WG-Split', () => {
  beforeEach(() => {
    useShoppingStore.getState().resetDemoData();
  });

  it('parseReceiptTextLocally erkennt Laden, Artikel, Multi-Buy & überspringt Pfand/MwSt/Summe', () => {
    const sampleReceipt = `
      REWE Markt GmbH
      Musterstraße 12
      Hafermilch Barista 1 L       2,19 A
      2 x Bio Eier                 5,98 A
      Kirschtomaten 500 g          1,99 A
      PFAND EINWEG                 0,25 A
      SUMME                       10,41
      EC-KARTE                    10,41
      MwSt A 7%                    0,68
    `;

    const parsed = parseReceiptTextLocally(sampleReceipt);
    expect(parsed.storeName).toBe('REWE');
    expect(parsed.totalEur).toBe(10.41);
    expect(parsed.items).toHaveLength(3);
    expect(parsed.items[0]).toMatchObject({
      normalizedName: 'Hafermilch Barista 1 L',
      quantity: 1,
      unit: 'L',
      totalPriceEur: 2.19,
    });
    expect(parsed.items[1]).toMatchObject({
      normalizedName: 'Bio Eier',
      quantity: 2,
      unit: '×',
      totalPriceEur: 5.98,
    });
  });

  it('estimateItemPrice skaliert g↔kg / ml↔L und erkennt günstigere Alternativ-Märkte', () => {
    const priceHistory: Record<string, ProductPriceMemory> = {
      hafermilch: {
        canonicalKey: 'hafermilch',
        displayName: 'Hafermilch',
        records: [
          { priceEur: 2.19, quantity: 1, unit: 'L', storeName: 'REWE', recordedAt: 2000 },
          { priceEur: 1.49, quantity: 1, unit: 'L', storeName: 'dm', recordedAt: 1500 },
        ],
      },
      gouda: {
        canonicalKey: 'gouda',
        displayName: 'Gouda',
        records: [
          { priceEur: 2.5, quantity: 250, unit: 'g', storeName: 'REWE', recordedAt: 2000 },
        ],
      },
    };

    const milkEst = estimateItemPrice(
      { name: 'Hafermilch', quantity: 2, unit: 'L' },
      priceHistory,
      'REWE',
    );
    expect(milkEst).not.toBeNull();
    expect(milkEst!.estimatedEur).toBe(4.38);
    expect(milkEst!.cheaperAt).toMatchObject({
      storeName: 'dm',
      estimatedEur: 2.98,
      savingsEur: 1.4,
    });

    const goudaEst = estimateItemPrice(
      { name: 'Gouda', quantity: 0.5, unit: 'kg' },
      priceHistory,
      'REWE',
    );
    expect(goudaEst!.estimatedEur).toBe(5);
  });

  it('estimateCartBudget trennt offene und abgehakte Posten sauber', () => {
    const priceHistory: Record<string, ProductPriceMemory> = {
      hafermilch: {
        canonicalKey: 'hafermilch',
        displayName: 'Hafermilch',
        records: [{ priceEur: 2.0, quantity: 1, unit: 'L', storeName: 'REWE', recordedAt: 1000 }],
      },
      apfel: {
        canonicalKey: 'apfel',
        displayName: 'Äpfel',
        records: [{ priceEur: 0.5, quantity: 1, unit: '×', storeName: 'REWE', recordedAt: 1000 }],
      },
    };

    const items: ShoppingItem[] = [
      {
        id: '1',
        name: 'Hafermilch',
        quantity: 2,
        unit: 'L',
        categoryId: 'dairy',
        icon: '🥛',
        order: 0,
        checked: false,
        updatedAt: 1,
      },
      {
        id: '2',
        name: 'Äpfel',
        quantity: 6,
        unit: '×',
        categoryId: 'produce',
        icon: '🍎',
        order: 1,
        checked: true,
        updatedAt: 2,
      },
    ];

    const summary = estimateCartBudget(items, priceHistory, 'REWE');
    expect(summary).toEqual({
      openEstimateEur: 4,
      checkedEstimateEur: 3,
      totalEstimateEur: 7,
      knownCount: 2,
      totalCount: 2,
    });
  });

  it('buildSplitSummaryText rechnet private Artikel korrekt heraus', () => {
    const lines: ReceiptLineItem[] = [
      {
        id: '1',
        rawName: 'Nudeln',
        normalizedName: 'Spaghetti',
        quantity: 2,
        unit: 'Pkg',
        totalPriceEur: 3.0,
        isPrivate: false,
        includeInHistory: true,
      },
      {
        id: '2',
        rawName: 'Tomaten',
        normalizedName: 'Passierte Tomaten',
        quantity: 1,
        unit: 'Pkg',
        totalPriceEur: 1.2,
        isPrivate: false,
        includeInHistory: true,
      },
      {
        id: '3',
        rawName: 'Schokolade',
        normalizedName: 'Schokolade',
        quantity: 1,
        unit: 'Tafel',
        totalPriceEur: 1.8,
        isPrivate: true,
        includeInHistory: true,
      },
    ];

    const summary = buildSplitSummaryText('REWE', lines, 2, new Date('2026-12-01').getTime());
    expect(summary).toContain('Gesamt: 6,00 €');
    expect(summary).toContain('Gemeinsam (2 Artikel): 4,20 € → je 2,10 € (bei 2 Pers.)');
    expect(summary).toContain('Privat rausgerechnet: 1,80 € (Schokolade (1,80 €))');
  });

  it('Store-Integration: saveReceiptAndPrices speichert Bon und aktualisiert priceHistory', () => {
    const store = useShoppingStore.getState();
    store.saveReceiptAndPrices({
      storeName: 'dm',
      listId: store.activeListId,
      totalEur: 3.98,
      items: [
        {
          id: 'r1',
          rawName: 'dmBio Haferdrink',
          normalizedName: 'Hafermilch',
          quantity: 2,
          unit: 'L',
          totalPriceEur: 2.98,
          isPrivate: false,
          includeInHistory: true,
        },
        {
          id: 'r2',
          rawName: 'Lippenbalsam',
          normalizedName: 'Lippenbalsam',
          quantity: 1,
          unit: '×',
          totalPriceEur: 1.0,
          isPrivate: true,
          includeInHistory: false,
        },
      ],
    });

    const state = useShoppingStore.getState();
    expect(state.receipts).toHaveLength(1);
    expect(state.receipts[0]).toMatchObject({
      storeName: 'dm',
      totalEur: 3.98,
      sharedTotalEur: 2.98,
      privateTotalEur: 1.0,
    });
    expect(state.priceHistory.hafermilch.records[0]).toMatchObject({
      priceEur: 2.98,
      quantity: 2,
      unit: 'L',
      storeName: 'dm',
    });
    expect(state.priceHistory.lippenbalsam).toBeUndefined();
  });

  it('erkennt Lidl-Abkürzungen & zweizeilige Mengenzeilen und speichert Foto-only-Bons', () => {
    const lidlReceipt = `
      LIDL Dienstleistung GmbH
      MILBONA SAUERRAHM         0,79 A
      BELBAKE MANDELN GEM.
        2 x 1,49                2,98 A
      SUMME                     3,77
    `;
    const parsed = parseReceiptTextLocally(lidlReceipt);
    expect(parsed.storeName).toBe('Lidl');
    expect(parsed.totalEur).toBe(3.77);
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[0].normalizedName).toBe('Sauerrahm');
    expect(parsed.items[1]).toMatchObject({
      normalizedName: 'Mandeln Gemahlen',
      quantity: 2,
      totalPriceEur: 2.98,
    });

    const store = useShoppingStore.getState();
    store.saveReceiptAndPrices({
      storeName: 'Lidl',
      listId: store.activeListId,
      totalEur: 24.8,
      items: [],
      photoDataUrl: 'data:image/webp;base64,AAAA',
      note: 'Wocheneinkauf',
    });

    const state = useShoppingStore.getState();
    expect(state.receipts[0]).toMatchObject({
      storeName: 'Lidl',
      totalEur: 24.8,
      itemCount: 0,
      photoDataUrl: 'data:image/webp;base64,AAAA',
      note: 'Wocheneinkauf',
    });
  });
});
