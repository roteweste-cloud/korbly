import { describe, expect, it } from 'vitest';
import {
  areMergeableProductNames,
  chooseMergedDisplayName,
  consolidateDuplicateOpenItems,
} from '../utils/quantityMerge';
import { parseGermanVoiceInput } from '../utils/voiceParser';
import { useShoppingStore } from '../store/useShoppingStore';
import type { ShoppingItem } from '../types/shopping';

function item(id: string, name: string, quantity: number, order: number, unit = '×'): ShoppingItem {
  return {
    id,
    name,
    quantity,
    unit,
    categoryId: 'produce',
    icon: '📦',
    order,
    checked: false,
    updatedAt: 100,
  };
}

describe('Tolerantes Zusammenfassen', () => {
  it('fasst Singular, Plural, Füllwörter und Farbvarianten zusammen', () => {
    expect(areMergeableProductNames('Champignon', 'Champignons')).toBe(true);
    expect(areMergeableProductNames('Paprika', 'Paprikas')).toBe(true);
    expect(areMergeableProductNames('Paprika', 'mehrere Paprikas')).toBe(true);
    expect(areMergeableProductNames('Paprika', 'rote Paprikas')).toBe(true);
    expect(areMergeableProductNames('Zucchini', 'Zucchinis')).toBe(true);
    expect(areMergeableProductNames('Aubergine', 'Auberginen')).toBe(true);
    expect(areMergeableProductNames('Kürbis', 'Kürbisse')).toBe(true);
    expect(areMergeableProductNames('Walnuss', 'Walnüsse')).toBe(true);
    expect(areMergeableProductNames('Champignon', 'Champinon')).toBe(true); // Tippfehler
    expect(areMergeableProductNames('Zucchini', 'Zuchini')).toBe(true);
  });

  it('trennt verschiedene Farben und verschiedene Produkte', () => {
    expect(areMergeableProductNames('rote Paprika', 'gelbe Paprika')).toBe(false);
    expect(areMergeableProductNames('Eis', 'Ei')).toBe(false);
    expect(areMergeableProductNames('Mais', 'Mai')).toBe(false);
    expect(areMergeableProductNames('Rote Zwiebeln', 'Zwiebeln')).toBe(false);
    expect(areMergeableProductNames('Hafermilch', 'Milch')).toBe(false);
    expect(areMergeableProductNames('Melone', 'Zitrone')).toBe(false);
  });

  it('wählt bei Stückzahl > 1 die Mehrzahl und behält die Farbe', () => {
    expect(chooseMergedDisplayName('Champignon', 'Champignons', 3, '×')).toBe('Champignons');
    expect(chooseMergedDisplayName('Paprika', 'rote Paprikas', 3, '×')).toBe('Rote Paprikas');
    expect(chooseMergedDisplayName('Champignons', 'mehrere Champignon', 4, '×')).toBe('Champignons');
  });

  it('konsolidiert Duplikate deterministisch und idempotent', () => {
    const items = [item('b', 'Paprikas', 2, 1), item('a', 'Paprika', 1, 0), item('c', 'Milch', 1, 2, 'L')];
    const once = consolidateDuplicateOpenItems(items);
    const open = once.filter((i) => !i.deletedAt);
    expect(open.find((i) => i.id === 'a')).toMatchObject({ name: 'Paprikas', quantity: 3 });
    expect(once.find((i) => i.id === 'b')?.deletedAt).toBeTruthy();

    const twice = consolidateDuplicateOpenItems(once);
    expect(twice).toEqual(once);
    // Reihenfolge der Eingabe spielt keine Rolle
    expect(consolidateDuplicateOpenItems([...items].reverse())).toEqual(
      expect.arrayContaining(once),
    );
  });

  it('Sprachparser: "mehrere Paprikas" wird 3× Paprikas', () => {
    const [parsed] = parseGermanVoiceInput('mehrere Paprikas');
    expect(parsed).toMatchObject({ name: 'Paprikas', quantity: 3 });
  });

  it('Store: 1 Champignon + 2 Champignons = 3× Champignons', () => {
    useShoppingStore.getState().resetDemoData();
    const s = useShoppingStore.getState();
    s.addItem({ name: 'Champignon', quantity: 1, unit: '×', categoryId: 'produce' });
    s.addItem({ name: 'Champignons', quantity: 2, unit: '×', categoryId: 'produce' });
    s.addItem({ name: 'mehrere Champignons', quantity: 1, unit: '×', categoryId: 'produce' });
    const list = useShoppingStore.getState().lists[0];
    const open = list.items.filter((i) => !i.deletedAt && /champignon/i.test(i.name));
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ name: 'Champignons', quantity: 4 });
  });
});
