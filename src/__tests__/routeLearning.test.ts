import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultCategories } from '../data/defaultCategories';
import { useShoppingStore } from '../store/useShoppingStore';
import type { ShoppingItem } from '../types/shopping';
import { computeRouteSuggestion, extractTripRouteSample } from '../utils/routeLearning';

function makeCheckedItem(
  id: string,
  name: string,
  categoryId: string,
  checkedAt: number,
  order = 0,
): ShoppingItem {
  return {
    id,
    name,
    quantity: 1,
    unit: '×',
    categoryId,
    icon: '📦',
    order,
    checked: true,
    checkedAt,
    updatedAt: checkedAt,
  };
}

describe('Feature #1: Selbstlernender Laufweg (Auto-Route)', () => {
  beforeEach(() => {
    useShoppingStore.getState().resetDemoData();
  });

  it('ignoriert Mini-Einkäufe (< 3 Artikel oder < 2 Kategorien)', () => {
    const twoItems = [
      makeCheckedItem('1', 'Äpfel', 'produce', 1000),
      makeCheckedItem('2', 'Vollmilch', 'dairy', 2000),
    ];
    expect(extractTripRouteSample(twoItems)).toBeNull();

    const oneCategory = [
      makeCheckedItem('1', 'Äpfel', 'produce', 1000),
      makeCheckedItem('2', 'Bananen', 'produce', 2000),
      makeCheckedItem('3', 'Tomaten', 'produce', 3000),
    ];
    expect(extractTripRouteSample(oneCategory)).toBeNull();
  });

  it('extrahiert Kategorie- & Artikelreihenfolge robust gegen einzelne Ausreißer (Median)', () => {
    const items = [
      makeCheckedItem('1', 'Baguette', 'bakery', 1000),
      makeCheckedItem('2', 'Brötchen', 'bakery', 2000),
      makeCheckedItem('3', 'Äpfel', 'produce', 3000),
      makeCheckedItem('4', 'Kartoffeln', 'produce', 4000),
      makeCheckedItem('5', 'Vollmilch', 'dairy', 5000),
      makeCheckedItem('6', 'Gouda', 'dairy', 6000),
      // Ausreißer: Am Ende nochmal ein Backwaren-Artikel vergessen & geholt
      makeCheckedItem('7', 'Toastbrot', 'bakery', 9000),
    ];

    const sample = extractTripRouteSample(items, 10000);
    expect(sample).not.toBeNull();
    // Median-Rank: bakery = 1 (0, 1, 6), produce = 2.5 (2, 3), dairy = 4.5 (4, 5)
    expect(sample!.categorySequence).toEqual(['bakery', 'produce', 'dairy']);
    expect(sample!.itemSequenceByCategory.bakery).toEqual(['baguette', 'brötchen', 'toastbrot']);
    expect(sample!.itemSequenceByCategory.produce).toEqual(['apfel', 'kartoffel']);
  });

  it('berechnet Laufweg-Vorschlag, hält unbeobachtete Kategorien stabil und respektiert Dismiss', () => {
    const categories = createDefaultCategories(1);
    const s1 = extractTripRouteSample(
      [
        makeCheckedItem('1', 'Vollmilch', 'dairy', 1000),
        makeCheckedItem('2', 'Gouda', 'dairy', 2000),
        makeCheckedItem('3', 'Baguette', 'bakery', 3000),
        makeCheckedItem('4', 'Äpfel', 'produce', 4000),
      ],
      5000,
    )!;
    const s2 = extractTripRouteSample(
      [
        makeCheckedItem('5', 'Vollmilch', 'dairy', 11000),
        makeCheckedItem('6', 'Baguette', 'bakery', 12000),
        makeCheckedItem('7', 'Äpfel', 'produce', 13000),
      ],
      14000,
    )!;

    const suggestion = computeRouteSuggestion(categories, [s1, s2]);
    expect(suggestion).not.toBeNull();
    // Standard ist produce (0), bakery (1), dairy (2) -> gelernt ist dairy, bakery, produce
    expect(suggestion!.suggestedCategoryIds.slice(0, 3)).toEqual(['dairy', 'bakery', 'produce']);
    // Unbeobachtete Kategorien (z. B. meat an Index 3) bleiben an Ort und Stelle
    expect(suggestion!.suggestedCategoryIds[3]).toBe('meat');

    // Wenn genau diese Signatur abgelehnt wurde -> null
    expect(computeRouteSuggestion(categories, [s1, s2], suggestion!.signature)).toBeNull();
  });

  it('Store-Integration: clearCheckedItems speichert Laufweg-Probe und applyLearnedRoute sortiert Kategorien & Artikel', () => {
    const store = useShoppingStore.getState();
    const listId = store.activeListId;

    // Starter-Items gezielt in umgekehrter Reihenfolge abhaken: dairy -> bakery -> produce
    const findId = (name: string) =>
      useShoppingStore
        .getState()
        .lists.find((l) => l.id === listId)!
        .items.find((i) => i.name === name)!.id;

    // 1. Trip via checkedAt simulieren
    useShoppingStore.setState((s) => ({
      lists: s.lists.map((l) =>
        l.id !== listId
          ? l
          : {
              ...l,
              items: l.items.map((it) => {
                if (it.id === findId('Hafermilch')) return { ...it, checked: true, checkedAt: 1000 };
                if (it.id === findId('Gouda')) return { ...it, checked: true, checkedAt: 2000 };
                if (it.id === findId('Baguette')) return { ...it, checked: true, checkedAt: 3000 };
                if (it.id === findId('Kirschtomaten')) return { ...it, checked: true, checkedAt: 4000 };
                if (it.id === findId('Äpfel')) return { ...it, checked: true, checkedAt: 5000 };
                return it;
              }),
            },
      ),
    }));

    useShoppingStore.getState().clearCheckedItems();
    const afterClear = useShoppingStore.getState();
    expect(afterClear.routeLearning.samplesByList[listId]).toHaveLength(1);

    // 2. Laufweg anwenden (mit Live-Vorschlag aus 1 Trip mit >= 3 Kategorien / >= 4 Kategorien oder 2. Sample)
    const list = afterClear.lists.find((l) => l.id === listId)!;
    const samples = [
      ...afterClear.routeLearning.samplesByList[listId],
      {
        id: 'trip_2',
        completedAt: Date.now() + 1000,
        categorySequence: ['dairy', 'bakery', 'produce'],
        itemSequenceByCategory: { produce: ['kirschtomaten', 'apfel'] },
      },
    ];
    const suggestion = computeRouteSuggestion(list.categories, samples)!;
    expect(suggestion).not.toBeNull();

    useShoppingStore.getState().applyLearnedRoute(listId, suggestion);
    const updatedList = useShoppingStore
      .getState()
      .lists.find((l) => l.id === listId)!;
    const sortedCats = [...updatedList.categories].sort((a, b) => a.order - b.order);
    expect(sortedCats.slice(0, 3).map((c) => c.id)).toEqual(['dairy', 'bakery', 'produce']);
  });
});
